import { supabase } from './supabase';
import type { AnalysisResult, ExtractedProductData } from './scoring/types';

export interface SavedScanEntry {
  id: string;
  createdAt: string;
  extracted: ExtractedProductData;
  analysis: AnalysisResult;
  syncedToCloud: boolean;
}

const LOCAL_KEY = 'nutrigrade-scan-history-v1';
const ACTIVE_SCAN_KEY = 'nutrigrade-active-scan';
const MAX_LOCAL_ITEMS = 25;

function stripHeavyDataUrl(extracted: ExtractedProductData): ExtractedProductData {
  // Keep remote https URLs intact; skip huge base64 images inside localStorage quota if > 250KB
  if (
    extracted.productImageUrl &&
    extracted.productImageUrl.startsWith('data:') &&
    extracted.productImageUrl.length > 260_000
  ) {
    return { ...extracted, productImageUrl: null };
  }
  return extracted;
}

export function setActiveScan(entry: SavedScanEntry) {
  try {
    sessionStorage.setItem(ACTIVE_SCAN_KEY, JSON.stringify(entry));
  } catch {
    try {
      sessionStorage.setItem(
        ACTIVE_SCAN_KEY,
        JSON.stringify({ ...entry, extracted: stripHeavyDataUrl(entry.extracted) })
      );
    } catch {
      // ignore
    }
  }
}

export function getActiveScan(): SavedScanEntry | null {
  try {
    const raw = sessionStorage.getItem(ACTIVE_SCAN_KEY);
    return raw ? (JSON.parse(raw) as SavedScanEntry) : null;
  } catch {
    return null;
  }
}

export function loadLocalHistory(): SavedScanEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedScanEntry[]) : [];
  } catch {
    return [];
  }
}

function saveLocalHistory(items: SavedScanEntry[]) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(items.slice(0, MAX_LOCAL_ITEMS)));
  } catch {
    // If quota is tight, strip images and retry
    try {
      const compact = items.slice(0, 12).map((item) => ({
        ...item,
        extracted: stripHeavyDataUrl(item.extracted),
      }));
      localStorage.setItem(LOCAL_KEY, JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
}

export async function saveScanEntry(
  extracted: ExtractedProductData,
  analysis: AnalysisResult,
  userId?: string | null,
  existingId?: string
): Promise<SavedScanEntry> {
  const id = existingId || (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `scan-${Date.now()}`);
  const createdAt = new Date().toISOString();
  let syncedToCloud = false;

  if (supabase && userId) {
    const isRemoteImage = extracted.productImageUrl?.startsWith('https://');
    const payload = {
      id,
      user_id: userId,
      product_name: (extracted.productName || 'Unidentified Product').slice(0, 240),
      brand: extracted.brand ? extracted.brand.slice(0, 160) : null,
      barcode: extracted.barcode ? extracted.barcode.slice(0, 32) : null,
      category: extracted.category,
      scan_method: extracted.source === 'barcode_lookup' ? 'barcode_lookup' : extracted.source === 'hybrid' ? 'hybrid' : 'label_ai',
      overall_grade: analysis.overallGrade,
      numeric_score: analysis.scoreBreakdown.finalScore,
      nova_group: analysis.nova.group,
      confidence_score: analysis.confidence.overallScore,
      product_image_url: isRemoteImage ? extracted.productImageUrl : null,
      image_source: isRemoteImage ? extracted.imageSource ?? 'open_food_facts' : 'placeholder',
      extracted_data: stripHeavyDataUrl(extracted),
      analysis_result: analysis,
      user_corrected: Boolean(extracted.userCorrected),
    };

    const { error } = await supabase.from('scan_records').upsert(payload, { onConflict: 'id' });
    if (!error) syncedToCloud = true;
  }

  const entry: SavedScanEntry = { id, createdAt, extracted, analysis, syncedToCloud };
  const local = loadLocalHistory().filter((item) => item.id !== id);
  saveLocalHistory([entry, ...local]);
  setActiveScan(entry);
  return entry;
}

export async function loadHistory(userId?: string | null): Promise<SavedScanEntry[]> {
  const local = loadLocalHistory();
  if (!supabase || !userId) return local;

  const { data, error } = await supabase
    .from('scan_records')
    .select('id, created_at, extracted_data, analysis_result')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(40);

  if (error || !data) return local;

  const cloudEntries: SavedScanEntry[] = data.map((row) => ({
    id: row.id,
    createdAt: row.created_at,
    extracted: row.extracted_data as ExtractedProductData,
    analysis: row.analysis_result as AnalysisResult,
    syncedToCloud: true,
  }));

  const mergedMap = new Map<string, SavedScanEntry>();
  for (const c of cloudEntries) mergedMap.set(c.id, c);
  for (const l of local) {
    if (!mergedMap.has(l.id)) mergedMap.set(l.id, l);
  }
  return Array.from(mergedMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function deleteScanEntry(id: string, userId?: string | null): Promise<void> {
  const local = loadLocalHistory().filter((item) => item.id !== id);
  saveLocalHistory(local);
  if (supabase && userId) {
    await supabase.from('scan_records').delete().eq('id', id).eq('user_id', userId);
  }
}

export async function syncLocalHistoryToCloud(userId: string): Promise<number> {
  if (!supabase) return 0;
  const unsynced = loadLocalHistory().filter((item) => !item.syncedToCloud);
  let syncedCount = 0;
  for (const item of unsynced) {
    const saved = await saveScanEntry(item.extracted, item.analysis, userId, item.id);
    if (saved.syncedToCloud) syncedCount++;
  }
  return syncedCount;
}
