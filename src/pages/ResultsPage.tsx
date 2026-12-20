import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  ExternalLink,
  Factory,
  FlaskConical,
  HelpCircle,
  Info,
  Package,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { GradeBadge } from '../components/GradeBadge';
import { GradeScale } from '../components/GradeScale';
import { NutrientScale } from '../components/NutrientScale';
import { fetchDbGlossary } from '../lib/analysisApi';
import { useAuth } from '../lib/auth';
import { getActiveScan, loadHistory, saveScanEntry, type SavedScanEntry } from '../lib/historyStore';
import { analyzeProductData, GRADE_META } from '../lib/scoring/engine';
import { CATEGORY_LABELS } from '../lib/scoring/thresholds';
import type { ClaimVerdict, ExtractedProductData, FoodCategory, NutritionValues } from '../lib/scoring/types';

const IMAGE_SOURCE_LABEL: Record<string, string> = {
  catalog: 'Verified product catalog',
  open_food_facts: 'Open Food Facts product photo',
  manufacturer: 'Manufacturer packaging photo',
  user_uploaded: 'Your uploaded Product View',
  placeholder: 'No verified product image available',
};

const NOVA_COLORS: Record<number, { bg: string; text: string; border: string }> = {
  1: { bg: 'var(--grade-a-bg)', text: 'var(--grade-a-text)', border: 'var(--grade-a)' },
  2: { bg: 'var(--grade-b-bg)', text: 'var(--grade-b-text)', border: 'var(--grade-b)' },
  3: { bg: 'var(--grade-c-bg)', text: 'var(--grade-c-text)', border: 'var(--grade-c)' },
  4: { bg: 'var(--grade-d-bg)', text: 'var(--grade-d-text)', border: 'var(--grade-d)' },
};

const CLAIM_STYLE: Record<ClaimVerdict, { bg: string; color: string; icon: React.ReactNode }> = {
  supported: {
    bg: 'var(--grade-a-bg)',
    color: 'var(--grade-a-text)',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
  },
  qualified: {
    bg: 'var(--grade-c-bg)',
    color: 'var(--grade-c-text)',
    icon: <Info className="h-3.5 w-3.5" />,
  },
  examine_closely: {
    bg: 'var(--grade-d-bg)',
    color: 'var(--grade-d-text)',
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
  insufficient_data: {
    bg: 'var(--grade-unknown-bg)',
    color: 'var(--grade-unknown-text)',
    icon: <HelpCircle className="h-3.5 w-3.5" />,
  },
};

export function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();

  const [entry, setEntry] = useState<SavedScanEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDetailed, setShowDetailed] = useState(false);
  const [ingredientFilter, setIngredientFilter] = useState('');
  const [showEditor, setShowEditor] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const sessionActive = getActiveScan();
      if (sessionActive && (!id || sessionActive.id === id)) {
        if (active) {
          setEntry(sessionActive);
          setLoading(false);
        }
        return;
      }
      const all = await loadHistory(user?.id ?? null);
      const found = all.find((item) => item.id === id) ?? all[0] ?? null;
      if (active) {
        setEntry(found);
        setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [id, user?.id]);

  const filteredIngredients = useMemo(() => {
    if (!entry) return [];
    const q = ingredientFilter.trim().toLowerCase();
    if (!q) return entry.analysis.decodedIngredients;
    return entry.analysis.decodedIngredients.filter(
      (i) =>
        i.canonicalName.toLowerCase().includes(q) ||
        i.rawName.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        (i.insCode ?? '').toLowerCase().includes(q)
    );
  }, [entry, ingredientFilter]);

  const handleSaveCorrection = async (updatedExtracted: ExtractedProductData) => {
    if (!entry) return;
    const glossary = await fetchDbGlossary();
    const marked: ExtractedProductData = { ...updatedExtracted, userCorrected: true };
    const updatedAnalysis = analyzeProductData(marked, glossary);
    const saved = await saveScanEntry(marked, updatedAnalysis, user?.id ?? null, entry.id);
    setEntry(saved);
    setShowEditor(false);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-20 text-center text-sm text-[var(--text-secondary)]">
        Loading analysis report…
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="surface-card rounded-3xl p-8">
          <Package className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
          <h1 className="mt-4 font-display text-xl font-bold text-[var(--text-primary)]">No scan report found</h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Start a new food label scan or barcode lookup to view your nutritional analysis report.
          </p>
          <Link to="/scan" className="btn-brand mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold">
            Go to Food Scanner
          </Link>
        </div>
      </div>
    );
  }

  const { extracted, analysis } = entry;
  const gradeMeta = GRADE_META[analysis.overallGrade];
  const declaredAllergens = analysis.alerts.filter(
    (a) => a.type === 'allergen_declared' || a.type === 'allergen_may_contain'
  );
  const ingredientObs = analysis.alerts.filter(
    (a) => a.type === 'ingredient_observation' || a.type === 'regulatory_note'
  );

  // Macro chart data (per 100g/ml)
  const macroChartData = [
    { name: 'Carbs', value: analysis.nutritionPer100.carbohydratesG ?? 0, fill: '#3b82f6' },
    { name: 'Sugars', value: analysis.nutritionPer100.totalSugarsG ?? 0, fill: '#f59e0b' },
    { name: 'Total Fat', value: analysis.nutritionPer100.totalFatG ?? 0, fill: '#ef4444' },
    { name: 'Sat. Fat', value: analysis.nutritionPer100.saturatedFatG ?? 0, fill: '#dc2626' },
    { name: 'Protein', value: analysis.nutritionPer100.proteinG ?? 0, fill: '#0c8a44' },
    { name: 'Fibre', value: analysis.nutritionPer100.dietaryFibreG ?? 0, fill: '#65a30d' },
  ];

  const hasAnyImage = Boolean(extracted.productImageUrl) && !imageError;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 animate-fade-up">
      {/* Top action bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/scan"
          className="btn-secondary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Scanner
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEditor(true)}
            className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
          >
            <Edit3 className="h-3.5 w-3.5 text-[var(--brand)]" />
            Review / Edit Values
          </button>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold"
            style={{
              backgroundColor:
                analysis.confidence.band === 'high'
                  ? 'var(--grade-a-bg)'
                  : analysis.confidence.band === 'moderate'
                  ? 'var(--grade-c-bg)'
                  : 'var(--grade-d-bg)',
              borderColor: 'var(--border-subtle)',
              color:
                analysis.confidence.band === 'high'
                  ? 'var(--grade-a-text)'
                  : analysis.confidence.band === 'moderate'
                  ? 'var(--grade-c-text)'
                  : 'var(--grade-d-text)',
            }}
            title="Extraction confidence measures label readability & completeness — not scientific certainty."
          >
            <Sparkles className="h-3 w-3" />
            {analysis.confidence.overallScore}% confident
          </span>
        </div>
      </div>

      {/* Main Product Summary Card (clean layout aligned with PDF reference Page 4) */}
      <section className="surface-card-elevated rounded-3xl p-5 sm:p-8">
        <div className="grid gap-7 md:grid-cols-12 md:items-start">
          {/* Left: Product Photo Card */}
          <div className="md:col-span-4">
            <div
              className="flex aspect-square flex-col items-center justify-center overflow-hidden rounded-2xl border p-4"
              style={{
                backgroundColor: hasAnyImage ? '#ffffff' : 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {hasAnyImage ? (
                <img
                  src={extracted.productImageUrl!}
                  alt={extracted.productName || 'Analysed food product'}
                  className="max-h-full max-w-full rounded-lg object-contain"
                  onError={() => setImageError(true)}
                />
              ) : (
                <div className="text-center text-[var(--text-muted)]">
                  <Package className="mx-auto h-12 w-12 opacity-40" />
                  <p className="mt-2 text-xs font-medium">Product photo unavailable</p>
                </div>
              )}
            </div>
            <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
              {IMAGE_SOURCE_LABEL[extracted.imageSource || (hasAnyImage ? 'open_food_facts' : 'placeholder')]}
            </p>
          </div>

          {/* Right: Identity, Overall Grade & A-D Scale */}
          <div className="md:col-span-8 flex flex-col">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              {extracted.barcode && <span className="font-mono">Barcode: {extracted.barcode}</span>}
              {extracted.barcode && <span>·</span>}
              <span>{CATEGORY_LABELS[extracted.category]}</span>
              {extracted.userCorrected && (
                <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-text)]">
                  User-verified
                </span>
              )}
            </div>

            <h1 className="mt-1.5 font-display text-2xl font-extrabold text-[var(--text-primary)] sm:text-3xl">
              {extracted.productName || 'Unidentified Product'}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-[var(--text-secondary)]">
              {extracted.brand && <span className="font-medium">{extracted.brand}</span>}
              {extracted.variant && <span className="text-[var(--text-muted)]">· {extracted.variant}</span>}
              {extracted.sourceUrl && (
                <a
                  href={extracted.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--brand-text)] hover:underline"
                >
                  Source <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Grade highlight strip */}
            <div
              className="mt-6 flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between"
              style={{
                backgroundColor: gradeMeta.bgVar,
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-4">
                <GradeBadge grade={analysis.overallGrade} size="xl" showRing={false} />
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: gradeMeta.textVar }}>
                    Overall Nutritional Profile
                  </div>
                  <div className="font-display text-lg font-bold text-[var(--text-primary)] sm:text-xl">
                    {analysis.gradeLabel}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {analysis.shortExplanation}
                  </p>
                </div>
              </div>
            </div>

            {/* Visual A-to-D grade scale */}
            <div className="mt-5">
              <GradeScale grade={analysis.overallGrade} positionPercent={analysis.gradeScalePosition} />
            </div>

            {/* Quick metadata badges */}
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1 font-medium text-[var(--text-secondary)]">
                Values shown per {analysis.basisUnit}
                {analysis.scoreBreakdown.normalizedFromServing ? ' (converted from serving)' : ''}
              </span>
              {analysis.nova.group !== null ? (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold"
                  style={{
                    backgroundColor: NOVA_COLORS[analysis.nova.group].bg,
                    color: NOVA_COLORS[analysis.nova.group].text,
                    borderColor: NOVA_COLORS[analysis.nova.group].border,
                  }}
                >
                  <Factory className="h-3.5 w-3.5" />
                  {analysis.nova.label}
                </span>
              ) : (
                <span className="rounded-full bg-[var(--grade-unknown-bg)] px-3 py-1 font-medium text-[var(--grade-unknown-text)]">
                  NOVA Unavailable
                </span>
              )}
              {analysis.overallGrade === 'D' && (
                <span className="rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] text-[var(--text-muted)]">
                  Note: Nutritional profile only — not a safety rating
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Missing data callout when INSUFFICIENT */}
      {analysis.overallGrade === 'INSUFFICIENT' && (
        <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h2 className="font-display font-bold">Grade withheld — missing required label information</h2>
                <p className="mt-1 text-xs leading-relaxed">
                  Missing: <strong>{analysis.scoreBreakdown.missingRequiredForGrade.join(', ')}</strong>. We never assume
                  missing nutrients are zero. Add these values manually or upload a clearer photo.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowEditor(true)}
              className="shrink-0 rounded-full bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Fill Missing Values
            </button>
          </div>
        </div>
      )}

      {/* QUICK ANALYSIS (DEFAULT) */}
      <div className="mt-8 space-y-6">
        {/* Horizontal Visual Nutrition Scales */}
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">Nutritional Indicators</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Each horizontal scale uses nutrient-specific thresholds per {analysis.basisUnit}. Click any arrow for context.
              </p>
            </div>
            {analysis.nutritionPer100.energyKcal !== null && (
              <div className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
                Energy:{' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {Math.round(analysis.nutritionPer100.energyKcal)} kcal
                </strong>{' '}
                / {analysis.basisUnit}
              </div>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {analysis.nutrientIndicators.map((ind) => (
              <NutrientScale key={ind.key} indicator={ind} />
            ))}
          </div>
        </section>

        {/* NOVA + Alerts side-by-side */}
        <div className="grid gap-5 lg:grid-cols-2">
          {/* NOVA Processing Card (strictly separate from Grade) */}
          <section className="surface-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                  <Factory className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">Processing Level (NOVA)</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">Kept separate from A–D nutritional grade</p>
                </div>
              </div>
              {analysis.nova.group !== null && (
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl font-display text-lg font-extrabold text-white"
                  style={{ backgroundColor: NOVA_COLORS[analysis.nova.group].border }}
                >
                  {analysis.nova.group}
                </span>
              )}
            </div>

            <div className="mt-4">
              <div className="font-display text-sm font-bold text-[var(--text-primary)]">{analysis.nova.label}</div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {analysis.nova.shortDescription}
              </p>

              {/* 4-step visual NOVA bar */}
              <div className="mt-4 grid grid-cols-4 gap-1.5">
                {[1, 2, 3, 4].map((grp) => {
                  const active = analysis.nova.group === grp;
                  return (
                    <div
                      key={grp}
                      className={`rounded-lg py-1.5 text-center text-[11px] font-semibold transition-all ${
                        active ? 'text-white shadow-sm' : 'opacity-40 bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}
                      style={active ? { backgroundColor: NOVA_COLORS[grp].border } : undefined}
                    >
                      NOVA {grp}
                    </div>
                  );
                })}
              </div>

              {analysis.nova.markersFound.length > 0 && (
                <div className="mt-4">
                  <div className="text-[11px] font-semibold text-[var(--text-muted)]">Processing markers detected:</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {analysis.nova.markersFound.map((marker) => (
                      <span
                        key={marker}
                        className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      >
                        {marker}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Ingredient Alerts (Allergens clearly separated from Observations) */}
          <section className="surface-card rounded-3xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <ShieldAlert className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">Ingredient Alerts</h2>
                <p className="text-[11px] text-[var(--text-muted)]">Declared allergens separated from general observations</p>
              </div>
            </div>

            {declaredAllergens.length === 0 && ingredientObs.length === 0 ? (
              <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-3.5 text-xs text-[var(--text-secondary)]">
                No major allergens or flagged ingredient markers detected in the available text. Always check the
                physical packaging if you have severe food allergies.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {declaredAllergens.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
                      Allergen Information
                    </div>
                    <div className="space-y-2">
                      {declaredAllergens.map((alert) => (
                        <div
                          key={alert.id}
                          className="rounded-xl border border-red-200 bg-red-50/70 px-3 py-2.5 text-xs dark:border-red-900/50 dark:bg-red-950/30"
                        >
                          <div className="font-semibold text-red-800 dark:text-red-200">{alert.title}</div>
                          <p className="mt-0.5 text-red-700/90 dark:text-red-300/90">{alert.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {ingredientObs.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Ingredient Observations (Non-Allergen)
                    </div>
                    <div className="space-y-2">
                      {ingredientObs.slice(0, showDetailed ? undefined : 3).map((alert) => (
                        <div
                          key={alert.id}
                          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2.5 text-xs"
                        >
                          <div className="font-semibold text-[var(--text-primary)]">{alert.title}</div>
                          <p className="mt-0.5 text-[var(--text-secondary)]">{alert.detail}</p>
                        </div>
                      ))}
                      {!showDetailed && ingredientObs.length > 3 && (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          +{ingredientObs.length - 3} more observation(s) in Detailed Analysis below.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* Dedicated Section: Marketing Claims vs Label Reality */}
        <section className="surface-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                <Scale className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Marketing Claims vs Label Reality
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Compares front-of-pack statements against the actual ingredients list and nutrition facts.
                </p>
              </div>
            </div>
          </div>

          {analysis.claimsEvaluations.length === 0 ? (
            <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-secondary)]">
              No front-of-pack nutrition or marketing claims were detected on this product. Include a clear photo of the
              front packaging or add claims via <strong>Review / Edit Values</strong> to check claims such as “High
              Protein”, “No Added Sugar”, or “Multigrain”.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {analysis.claimsEvaluations.map((ev) => {
                const st = CLAIM_STYLE[ev.verdict];
                return (
                  <div
                    key={ev.claim}
                    className="rounded-2xl border p-4"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[var(--text-primary)]">“{ev.claim}”</span>
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{ backgroundColor: st.bg, color: st.color }}
                      >
                        {st.icon}
                        {ev.verdictLabel}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">{ev.summary}</p>
                    <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">{ev.evidence}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Two-Level Analysis Toggle Button (Collapsed by Default) */}
        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => setShowDetailed((prev) => !prev)}
            aria-expanded={showDetailed}
            className="btn-secondary inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold shadow-sm"
          >
            <FlaskConical className="h-4 w-4 text-[var(--brand)]" />
            {showDetailed ? 'Hide Detailed Analysis' : 'Explore Detailed Analysis'}
            {showDetailed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {!showDetailed && (
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Includes ingredient-by-ingredient decoder, charts, full nutrition table, scoring breakdown &amp; confidence audit.
            </p>
          )}
        </div>

        {/* -------------------- LEVEL 2: DETAILED ANALYSIS (EXPANDABLE) -------------------- */}
        {showDetailed && (
          <div className="space-y-6 pt-2 animate-fade-up">
            {/* Charts & Full Nutrition Breakdown */}
            <section className="surface-card rounded-3xl p-5 sm:p-7">
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Detailed Nutrition Breakdown
              </h2>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Macronutrient comparison per {analysis.basisUnit} and declared serving size side-by-side.
              </p>

              <div className="mt-6 grid gap-6 lg:grid-cols-12">
                <div className="lg:col-span-6 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={macroChartData} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} unit="g" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--bg-card)',
                          borderColor: 'var(--border-subtle)',
                          borderRadius: '12px',
                          fontSize: '12px',
                          color: 'var(--text-primary)',
                        }}
                        formatter={(val: number) => [`${val} g`, `Per ${analysis.basisUnit}`]}
                      />
                      <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                        {macroChartData.map((entryItem) => (
                          <Cell key={entryItem.name} fill={entryItem.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="lg:col-span-6 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)' }}>
                        <th className="py-2 pr-3 font-semibold">Nutrient</th>
                        <th className="py-2 px-2 font-semibold text-right">Per {analysis.basisUnit}</th>
                        {analysis.nutritionPerServing && (
                          <th className="py-2 pl-2 font-semibold text-right">
                            Per serve{analysis.servingSizeText ? ` (${analysis.servingSizeText})` : ''}
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {[
                        ['Energy', analysis.nutritionPer100.energyKcal, analysis.nutritionPerServing?.energyKcal, 'kcal'],
                        ['Total Fat', analysis.nutritionPer100.totalFatG, analysis.nutritionPerServing?.totalFatG, 'g'],
                        ['Saturated Fat', analysis.nutritionPer100.saturatedFatG, analysis.nutritionPerServing?.saturatedFatG, 'g'],
                        ['Trans Fat', analysis.nutritionPer100.transFatG, analysis.nutritionPerServing?.transFatG, 'g'],
                        ['Carbohydrates', analysis.nutritionPer100.carbohydratesG, analysis.nutritionPerServing?.carbohydratesG, 'g'],
                        ['Total Sugars', analysis.nutritionPer100.totalSugarsG, analysis.nutritionPerServing?.totalSugarsG, 'g'],
                        ['Added Sugars', analysis.nutritionPer100.addedSugarsG, analysis.nutritionPerServing?.addedSugarsG, 'g'],
                        ['Dietary Fibre', analysis.nutritionPer100.dietaryFibreG, analysis.nutritionPerServing?.dietaryFibreG, 'g'],
                        ['Protein', analysis.nutritionPer100.proteinG, analysis.nutritionPerServing?.proteinG, 'g'],
                        ['Sodium', analysis.nutritionPer100.sodiumMg, analysis.nutritionPerServing?.sodiumMg, 'mg'],
                        ['Salt', analysis.nutritionPer100.saltG, analysis.nutritionPerServing?.saltG, 'g'],
                      ].map(([label, per100Val, perServeVal, unit]) => (
                        <tr key={String(label)}>
                          <td className="py-2 pr-3 font-medium text-[var(--text-primary)]">{label}</td>
                          <td className="py-2 px-2 text-right font-mono text-[var(--text-secondary)]">
                            {per100Val !== null && per100Val !== undefined ? `${per100Val} ${unit}` : '—'}
                          </td>
                          {analysis.nutritionPerServing && (
                            <td className="py-2 pl-2 text-right font-mono text-[var(--text-muted)]">
                              {perServeVal !== null && perServeVal !== undefined ? `${perServeVal} ${unit}` : '—'}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* Ingredient-by-Ingredient Decoder */}
            <section className="surface-card rounded-3xl p-5 sm:p-7">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Ingredient Decoder ({analysis.decodedIngredients.length})
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Neutral explanations from our curated FSSAI / Codex glossary. Unmatched items are flagged honestly.
                  </p>
                </div>
                {analysis.decodedIngredients.length > 0 && (
                  <div className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={ingredientFilter}
                      onChange={(e) => setIngredientFilter(e.target.value)}
                      placeholder="Filter ingredients or INS..."
                      className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-page)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {analysis.decodedIngredients.length === 0 ? (
                <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-4 text-xs text-[var(--text-secondary)]">
                  Ingredients list was missing or unreadable. Upload a clear ingredients photo or add it in the editor.
                </p>
              ) : (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {filteredIngredients.map((ing, idx) => (
                    <div
                      key={`${ing.rawName}-${idx}`}
                      className="rounded-2xl border p-4"
                      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                            {ing.canonicalName}
                          </div>
                          {ing.rawName !== ing.canonicalName && (
                            <div className="text-[11px] text-[var(--text-muted)]">On label: {ing.rawName}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {ing.insCode && (
                            <span className="rounded-full bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                              {ing.insCode}
                            </span>
                          )}
                          <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-text)]">
                            {ing.category}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-[var(--text-secondary)]">{ing.summary}</p>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        <strong className="text-[var(--text-primary)]">Purpose:</strong> {ing.purpose}
                      </p>
                      {ing.nutritionNotes && (
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                          <strong>Nutrition:</strong> {ing.nutritionNotes}
                        </p>
                      )}
                      {ing.considerations && (
                        <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                          <strong>Note:</strong> {ing.considerations}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Scoring Breakdown + Confidence Audit */}
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="surface-card rounded-3xl p-5 sm:p-6">
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Deterministic Scoring Breakdown
                </h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{analysis.scoreBreakdown.algorithm}</p>
                {analysis.scoreBreakdown.finalScore !== null ? (
                  <div className="mt-4 space-y-2">
                    {analysis.scoreBreakdown.components.map((comp) => (
                      <div
                        key={comp.name}
                        className="flex items-center justify-between rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[var(--text-primary)]">{comp.name}</span>
                          <span className="ml-2 text-[var(--text-muted)]">{comp.value}</span>
                        </div>
                        <span
                          className={`font-mono font-semibold ${
                            comp.kind === 'positive'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : comp.kind === 'negative'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {comp.kind === 'positive' ? `−${comp.points}` : comp.kind === 'negative' ? `+${comp.points}` : '0'} pts
                        </span>
                      </div>
                    ))}
                    <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm font-bold" style={{ borderColor: 'var(--border-subtle)' }}>
                      <span>Final Score (Negative − Positive)</span>
                      <span className="font-mono">
                        {analysis.scoreBreakdown.negativePoints} − {analysis.scoreBreakdown.positivePoints} = {analysis.scoreBreakdown.finalScore}
                      </span>
                    </div>
                    {analysis.scoreBreakdown.proteinExclusionReason && (
                      <p className="mt-2 rounded-xl border border-amber-300/60 bg-amber-50/70 p-3 text-[11px] text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                        {analysis.scoreBreakdown.proteinExclusionReason}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-[var(--text-secondary)]">
                    Score withheld because required fields are missing.
                  </p>
                )}
              </section>

              <section className="surface-card rounded-3xl p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Confidence Audit
                  </h3>
                  <span className="font-mono text-base font-bold text-[var(--brand-text)]">
                    {analysis.confidence.overallScore}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{analysis.confidence.bandLabel}</p>
                <div className="mt-4 space-y-3">
                  {analysis.confidence.factors.map((f) => {
                    const pct = Math.round((f.score / f.maxScore) * 100);
                    return (
                      <div key={f.name}>
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[var(--text-primary)]">{f.name}</span>
                          <span className="font-mono text-[var(--text-muted)]">
                            {f.score}/{f.maxScore}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                          <div className="h-full rounded-full bg-[var(--brand)]" style={{ width: `${pct}%` }} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{f.note}</p>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {analysis.confidence.disclaimer}
                </p>

                {/* Cross-field consistency checks */}
                <div className="mt-4 border-t pt-3 space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Internal Consistency Checks
                  </div>
                  {analysis.consistencyChecks.map((chk) => (
                    <div key={chk.name} className="flex items-start gap-2 text-[11px]">
                      {chk.status === 'pass' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      ) : chk.status === 'warning' ? (
                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                      ) : (
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                      )}
                      <span className="text-[var(--text-secondary)]">
                        <strong>{chk.name}:</strong> {chk.message}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>

            {/* Limitations & Transparency Footer */}
            <section className="surface-card rounded-2xl p-5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2 font-display font-bold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--brand)]" />
                Limitations &amp; Transparency
              </div>
              <ul className="mt-2 list-disc pl-5 space-y-1">
                {analysis.limitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
              {extracted.ingredientsRaw && (
                <div className="mt-3 rounded-xl bg-[var(--bg-subtle)] p-3 font-mono text-[11px] text-[var(--text-muted)]">
                  <strong className="font-sans text-[var(--text-secondary)]">Raw ingredients text: </strong>
                  {extracted.ingredientsRaw}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Layer 3: User-Assisted Confirmation / Correction Modal */}
      {showEditor && (
        <CorrectionEditorModal
          extracted={extracted}
          onSave={handleSaveCorrection}
          onClose={() => setShowEditor(false)}
        />
      )}
    </div>
  );
}

interface CorrectionEditorModalProps {
  extracted: ExtractedProductData;
  onSave: (updated: ExtractedProductData) => Promise<void>;
  onClose: () => void;
}

function CorrectionEditorModal({ extracted, onSave, onClose }: CorrectionEditorModalProps) {
  const [productName, setProductName] = useState(extracted.productName || '');
  const [brand, setBrand] = useState(extracted.brand || '');
  const [category, setCategory] = useState<FoodCategory>(extracted.category);
  const [ingredientsRaw, setIngredientsRaw] = useState(extracted.ingredientsRaw || '');
  const [claimsText, setClaimsText] = useState((extracted.marketingClaims || []).join(', '));
  const [nutr, setNutr] = useState<Record<string, string>>(() => ({
    energyKcal: extracted.nutritionPer100.energyKcal?.toString() ?? '',
    totalFatG: extracted.nutritionPer100.totalFatG?.toString() ?? '',
    saturatedFatG: extracted.nutritionPer100.saturatedFatG?.toString() ?? '',
    carbohydratesG: extracted.nutritionPer100.carbohydratesG?.toString() ?? '',
    totalSugarsG: extracted.nutritionPer100.totalSugarsG?.toString() ?? '',
    addedSugarsG: extracted.nutritionPer100.addedSugarsG?.toString() ?? '',
    dietaryFibreG: extracted.nutritionPer100.dietaryFibreG?.toString() ?? '',
    proteinG: extracted.nutritionPer100.proteinG?.toString() ?? '',
    sodiumMg: extracted.nutritionPer100.sodiumMg?.toString() ?? '',
    saltG: extracted.nutritionPer100.saltG?.toString() ?? '',
  }));
  const [saving, setSaving] = useState(false);

  const parseField = (val: string): number | null => {
    const trimmed = val.trim();
    if (trimmed === '') return null;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updatedNutrition: NutritionValues = {
        ...extracted.nutritionPer100,
        energyKcal: parseField(nutr.energyKcal),
        totalFatG: parseField(nutr.totalFatG),
        saturatedFatG: parseField(nutr.saturatedFatG),
        carbohydratesG: parseField(nutr.carbohydratesG),
        totalSugarsG: parseField(nutr.totalSugarsG),
        addedSugarsG: parseField(nutr.addedSugarsG),
        dietaryFibreG: parseField(nutr.dietaryFibreG),
        proteinG: parseField(nutr.proteinG),
        sodiumMg: parseField(nutr.sodiumMg),
        saltG: parseField(nutr.saltG),
      };
      const updated: ExtractedProductData = {
        ...extracted,
        productName: productName.trim() || extracted.productName,
        brand: brand.trim() || null,
        category,
        ingredientsRaw: ingredientsRaw.trim() || null,
        ingredientsList: [],
        marketingClaims: claimsText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        nutritionPer100: updatedNutrition,
        nutritionBasis: category === 'beverages' ? 'per_100ml' : 'per_100g',
        uncertainties: [],
      };
      await onSave(updated);
    } finally {
      setSaving(false);
    }
  };

  const fields: Array<{ key: string; label: string; unit: string }> = [
    { key: 'energyKcal', label: 'Energy', unit: 'kcal' },
    { key: 'totalFatG', label: 'Total Fat', unit: 'g' },
    { key: 'saturatedFatG', label: 'Saturated Fat', unit: 'g' },
    { key: 'carbohydratesG', label: 'Carbohydrates', unit: 'g' },
    { key: 'totalSugarsG', label: 'Total Sugars', unit: 'g' },
    { key: 'addedSugarsG', label: 'Added Sugars', unit: 'g' },
    { key: 'dietaryFibreG', label: 'Dietary Fibre', unit: 'g' },
    { key: 'proteinG', label: 'Protein', unit: 'g' },
    { key: 'sodiumMg', label: 'Sodium', unit: 'mg' },
    { key: 'saltG', label: 'Salt', unit: 'g' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Review and correct extracted label values"
    >
      <div className="surface-card-elevated flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl animate-fade-up">
        <div className="flex items-center justify-between border-b px-5 py-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">Review &amp; Correct Label Data</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Values should be per 100 {category === 'beverages' ? 'ml' : 'g'}. Leave blank if not printed on the pack.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-1.5 hover:bg-[var(--bg-subtle)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Product Name</label>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Brand</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Food Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FoodCategory)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm"
            >
              {Object.entries(CATEGORY_LABELS).map(([val, lbl]) => (
                <option key={val} value={val}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {fields.map((f) => (
              <div key={f.key}>
                <label className="mb-1 block text-[11px] font-medium text-[var(--text-secondary)]">
                  {f.label} ({f.unit})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={nutr[f.key]}
                  onChange={(e) => setNutr((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder="N/A"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 font-mono text-sm"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Ingredients List (comma-separated)
            </label>
            <textarea
              rows={3}
              value={ingredientsRaw}
              onChange={(e) => setIngredientsRaw(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
              Front-of-Pack Claims (comma-separated, e.g. High Protein, No Added Sugar)
            </label>
            <input
              type="text"
              value={claimsText}
              onChange={(e) => setClaimsText(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button type="button" onClick={onClose} className="btn-secondary rounded-full px-5 py-2 text-xs font-semibold">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-brand rounded-full px-6 py-2 text-xs font-semibold">
              {saving ? 'Recalculating…' : 'Save & Recalculate Grade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
