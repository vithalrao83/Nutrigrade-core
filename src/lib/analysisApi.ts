import { supabase } from './supabase';
import { analyzeProductData } from './scoring/engine';
import type { GlossaryEntry } from './scoring/ingredients';
import type { AnalysisResult, ExtractedProductData } from './scoring/types';

export interface AnalyzeLabelRequest {
  productViewImages: string[];
  labelImages: string[];
  hintBarcode?: string;
}

export class AnalysisApiError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'AnalysisApiError';
    this.code = code;
  }
}

let cachedDbGlossary: GlossaryEntry[] | null = null;

export async function fetchDbGlossary(): Promise<GlossaryEntry[]> {
  if (cachedDbGlossary) return cachedDbGlossary;
  if (!supabase) return [];
  try {
    const { data, error } = await supabase
      .from('ingredient_glossary')
      .select('canonical_name, aliases, ins_codes, category, summary, purpose, nutrition_notes, considerations, nova_marker, source_ref');
    if (error || !data) return [];
    cachedDbGlossary = data.map((row) => ({
      canonicalName: row.canonical_name,
      aliases: row.aliases ?? [],
      insCodes: row.ins_codes ?? [],
      category: row.category.replace(/_/g, ' / ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
      summary: row.summary,
      purpose: row.purpose,
      nutritionNotes: row.nutrition_notes ?? null,
      considerations: row.considerations ?? null,
      novaMarker: row.nova_marker ?? null,
      sourceRef: row.source_ref ?? null,
    }));
    return cachedDbGlossary;
  } catch {
    return [];
  }
}

/**
 * Layer 1: AI-powered food label extraction via Supabase Edge Function (Gemini API key stays server-side).
 * Scoring is then computed deterministically by `analyzeProductData`.
 */
export async function analyzeLabelImages(
  req: AnalyzeLabelRequest,
  onStage?: (stageIndex: number) => void
): Promise<{ extracted: ExtractedProductData; analysis: AnalysisResult }> {
  if (!supabase) {
    throw new AnalysisApiError(
      'Supabase backend is not configured yet. Please check your environment variables.',
      'SUPABASE_MISSING'
    );
  }

  onStage?.(0); // Identifying product
  const { data, error } = await supabase.functions.invoke('analyze-label', {
    body: {
      productViewImages: req.productViewImages,
      labelImages: req.labelImages,
      hintBarcode: req.hintBarcode,
    },
  });

  if (error) {
    // Attempt to parse structured Edge Function error JSON
    let message = 'AI label analysis could not be completed. Please try again.';
    let code = 'EDGE_ERROR';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        const errBody = await ctx.json();
        if (errBody?.error) message = errBody.error;
        if (errBody?.code) code = errBody.code;
      } else if (error.message) {
        message = error.message;
      }
    } catch {
      if (error.message) message = error.message;
    }
    throw new AnalysisApiError(message, code);
  }

  if (!data?.extracted) {
    throw new AnalysisApiError(
      data?.error || 'Could not extract structured label information.',
      data?.code
    );
  }

  onStage?.(1); // Reading ingredients
  const extracted = data.extracted as ExtractedProductData;

  // Fallback to user's Product View photo if no clean catalog/OFF match was found
  if (!extracted.productImageUrl && req.productViewImages.length > 0) {
    extracted.productImageUrl = req.productViewImages[0];
    extracted.imageSource = 'user_uploaded';
  }

  onStage?.(2); // Loading reference glossary & evaluating nutrition
  const glossary = await fetchDbGlossary();

  onStage?.(3); // Calculating deterministic grade & indicators
  const analysis = analyzeProductData(extracted, glossary);

  onStage?.(4); // Preparing results
  return { extracted, analysis };
}

/**
 * Layer 2: Barcode lookup via Supabase Edge Function (Open Food Facts v2 + DB cache).
 */
export async function lookupBarcode(
  rawBarcode: string,
  onStage?: (stageIndex: number) => void
): Promise<{ found: true; extracted: ExtractedProductData; analysis: AnalysisResult } | { found: false; reason: string; barcode: string }> {
  const barcode = rawBarcode.replace(/\D/g, '');
  if (!/^\d{8,14}$/.test(barcode)) {
    throw new AnalysisApiError('Please enter a valid 8 to 14 digit barcode number.', 'INVALID_BARCODE');
  }

  if (!supabase) {
    throw new AnalysisApiError('Supabase backend is not configured.', 'SUPABASE_MISSING');
  }

  onStage?.(0);
  const { data, error } = await supabase.functions.invoke('lookup-barcode', {
    body: { barcode },
  });

  if (error) {
    throw new AnalysisApiError(
      'Unable to reach the barcode lookup service right now. You can try label scanning instead.',
      'LOOKUP_ERROR'
    );
  }

  if (!data?.found || !data?.extracted) {
    return {
      found: false,
      barcode,
      reason:
        data?.reason ||
        'This barcode was not found in our database. Continue by scanning the product label instead.',
    };
  }

  onStage?.(2);
  const glossary = await fetchDbGlossary();
  const extracted = data.extracted as ExtractedProductData;

  onStage?.(3);
  const analysis = analyzeProductData(extracted, glossary);

  onStage?.(4);
  return { found: true, extracted, analysis };
}
