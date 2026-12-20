import { detectAlerts } from './allergens';
import { evaluateMarketingClaims } from './claims';
import { decodeIngredients, splitIngredientsList, type GlossaryEntry } from './ingredients';
import { classifyNova } from './nova';
import { BEVERAGE_THRESHOLDS, CATEGORY_LABELS, SOLID_THRESHOLDS } from './thresholds';
import type {
  AnalysisResult,
  ConfidenceBreakdown,
  ConsistencyCheck,
  ExtractedProductData,
  FoodCategory,
  IndicatorLevel,
  NutrientIndicator,
  NutriGrade,
  NutritionValues,
  ScoreBreakdown,
} from './types';

export const ENGINE_VERSION = '2026.1-ns2023-fssai';

// ---------------------------------------------------------------------------
// Utility: exact step table lookup (Nutri-Score 2023 Scientific Committee)
// ---------------------------------------------------------------------------
function stepPoints(value: number, cutoffs: number[]): number {
  let pts = 0;
  for (const cutoff of cutoffs) {
    if (value > cutoff) pts++;
    else break;
  }
  return pts;
}

const SOLID_ENERGY_KJ_CUTOFFS = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
const SOLID_SUGAR_CUTOFFS = [3.4, 6.8, 10, 14, 17, 20, 24, 27, 31, 34, 37, 41, 44, 48, 51];
const SOLID_SATFAT_CUTOFFS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SOLID_SALT_CUTOFFS = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0, 3.2, 3.4, 3.6, 3.8, 4.0];
const SOLID_FIBRE_CUTOFFS = [3.0, 4.1, 5.2, 6.3, 7.4];
const SOLID_PROTEIN_CUTOFFS = [2.4, 4.8, 7.2, 9.6, 12, 14, 17];

const BEV_ENERGY_KJ_CUTOFFS = [30, 90, 150, 210, 240, 270, 300, 330, 360, 390];
const BEV_SUGAR_CUTOFFS = [0.5, 2, 3.5, 5, 6, 7, 8, 9, 10, 11];
const BEV_FIBRE_CUTOFFS = [3.0, 4.1, 5.2, 6.3, 7.4];
const BEV_PROTEIN_CUTOFFS = [1.2, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0];

function fvlPointsSolid(percent: number): number {
  if (percent > 80) return 5;
  if (percent > 60) return 2;
  if (percent > 40) return 1;
  return 0;
}

function fvlPointsBeverage(percent: number): number {
  if (percent > 80) return 6;
  if (percent > 60) return 4;
  if (percent > 40) return 2;
  return 0;
}

// ---------------------------------------------------------------------------
// Grade Metadata (NO safety language! Always nutritional profile framing.)
// ---------------------------------------------------------------------------
export const GRADE_META: Record<
  NutriGrade,
  { label: string; shortTag: string; description: string; colorVar: string; bgVar: string; textVar: string }
> = {
  A: {
    label: 'Better nutritional profile',
    shortTag: 'Better profile',
    description: 'More favourable balance of energy, sugars, saturated fat, sodium, fibre, and protein for its category.',
    colorVar: 'var(--grade-a)',
    bgVar: 'var(--grade-a-bg)',
    textVar: 'var(--grade-a-text)',
  },
  B: {
    label: 'Generally good nutritional profile',
    shortTag: 'Generally good',
    description: 'Overall solid nutritional composition with moderate levels of nutrients to limit.',
    colorVar: 'var(--grade-b)',
    bgVar: 'var(--grade-b-bg)',
    textVar: 'var(--grade-b-text)',
  },
  C: {
    label: 'Consider limiting frequency or portion size',
    shortTag: 'Moderate balance',
    description: 'Contains notable amounts of one or more nutrients to limit (such as sugar, salt, or saturated fat).',
    colorVar: 'var(--grade-c)',
    bgVar: 'var(--grade-c-bg)',
    textVar: 'var(--grade-c-text)',
  },
  D: {
    label: 'Less favourable nutritional profile',
    shortTag: 'Less favourable',
    description: 'High in nutrients typically recommended to limit (energy density, sugars, saturated fat, or sodium). This reflects nutritional profile, not food safety.',
    colorVar: 'var(--grade-d)',
    bgVar: 'var(--grade-d-bg)',
    textVar: 'var(--grade-d-text)',
  },
  INSUFFICIENT: {
    label: 'Not Enough Information',
    shortTag: 'Needs more data',
    description: 'Essential nutrition facts are missing or unreadable. Nutrigrade withholds the grade rather than guessing.',
    colorVar: 'var(--grade-unknown)',
    bgVar: 'var(--grade-unknown-bg)',
    textVar: 'var(--grade-unknown-text)',
  },
};

// ---------------------------------------------------------------------------
// Basis Normalization (never confuse per-serving with per-100g/ml!)
// ---------------------------------------------------------------------------
function scaleNutrition(values: NutritionValues, factor: number): NutritionValues {
  const s = (n: number | null | undefined) => (typeof n === 'number' && Number.isFinite(n) ? Number((n * factor).toFixed(2)) : null);
  return {
    energyKcal: s(values.energyKcal),
    energyKj: s(values.energyKj),
    totalFatG: s(values.totalFatG),
    saturatedFatG: s(values.saturatedFatG),
    transFatG: s(values.transFatG),
    carbohydratesG: s(values.carbohydratesG),
    totalSugarsG: s(values.totalSugarsG),
    addedSugarsG: s(values.addedSugarsG),
    dietaryFibreG: s(values.dietaryFibreG),
    proteinG: s(values.proteinG),
    sodiumMg: s(values.sodiumMg),
    saltG: s(values.saltG),
    cholesterolMg: s(values.cholesterolMg),
    calciumMg: s(values.calciumMg),
    ironMg: s(values.ironMg),
    potassiumMg: s(values.potassiumMg),
  };
}

function resolvePer100(extracted: ExtractedProductData): {
  per100: NutritionValues;
  normalizedFromServing: boolean;
  basisUnit: '100 g' | '100 ml';
  basisKey: 'per_100g' | 'per_100ml';
} {
  const isBev = extracted.category === 'beverages' || extracted.nutritionBasis === 'per_100ml' || extracted.servingSizeUnit === 'ml';
  const basisUnit: '100 g' | '100 ml' = isBev ? '100 ml' : '100 g';
  const basisKey: 'per_100g' | 'per_100ml' = isBev ? 'per_100ml' : 'per_100g';

  const hasPer100Core = [
    extracted.nutritionPer100.energyKcal,
    extracted.nutritionPer100.totalSugarsG,
    extracted.nutritionPer100.saturatedFatG,
    extracted.nutritionPer100.sodiumMg,
    extracted.nutritionPer100.saltG,
  ].some((v) => v !== null && v !== undefined);

  if (hasPer100Core) {
    return {
      per100: { ...extracted.nutritionPer100 },
      normalizedFromServing: false,
      basisUnit,
      basisKey,
    };
  }

  // Only convert from per-serving if serving size numeric weight/volume is explicitly known
  if (
    extracted.nutritionPerServing &&
    extracted.servingSizeValue &&
    extracted.servingSizeValue > 0 &&
    extracted.servingSizeValue <= 2000
  ) {
    const factor = 100 / extracted.servingSizeValue;
    return {
      per100: scaleNutrition(extracted.nutritionPerServing, factor),
      normalizedFromServing: true,
      basisUnit,
      basisKey,
    };
  }

  return {
    per100: { ...extracted.nutritionPer100 },
    normalizedFromServing: false,
    basisUnit,
    basisKey,
  };
}

// ---------------------------------------------------------------------------
// Consistency Checks (catches OCR errors & unit swaps!)
// ---------------------------------------------------------------------------
function runConsistencyChecks(n: NutritionValues, basisUnit: string): ConsistencyCheck[] {
  const checks: ConsistencyCheck[] = [];

  if (n.energyKcal !== null && n.proteinG !== null && n.carbohydratesG !== null && n.totalFatG !== null) {
    const expected = n.proteinG * 4 + n.carbohydratesG * 4 + n.totalFatG * 9;
    const diff = Math.abs(expected - n.energyKcal);
    const tolerance = Math.max(45, expected * 0.22);
    checks.push({
      name: 'Energy vs. Macronutrients',
      status: diff <= tolerance ? 'pass' : 'warning',
      message:
        diff <= tolerance
          ? `Declared energy (${Math.round(n.energyKcal)} kcal) aligns with macro calories (~${Math.round(expected)} kcal).`
          : `Declared energy (${Math.round(n.energyKcal)} kcal) differs noticeably from macros (~${Math.round(expected)} kcal). Double-check OCR extraction.`,
    });
  } else {
    checks.push({
      name: 'Energy vs. Macronutrients',
      status: 'skipped',
      message: 'Not all macronutrients (fat, carbs, protein) were available to cross-check energy.',
    });
  }

  if (n.totalFatG !== null && n.saturatedFatG !== null) {
    const ok = n.saturatedFatG <= n.totalFatG + 0.5;
    checks.push({
      name: 'Saturated Fat ≤ Total Fat',
      status: ok ? 'pass' : 'warning',
      message: ok
        ? `Consistent (${n.saturatedFatG} g saturated of ${n.totalFatG} g total fat).`
        : `Saturated fat (${n.saturatedFatG} g) exceeds total fat (${n.totalFatG} g) per ${basisUnit} — likely a reading error.`,
    });
  }

  if (n.carbohydratesG !== null && n.totalSugarsG !== null) {
    const ok = n.totalSugarsG <= n.carbohydratesG + 0.8;
    checks.push({
      name: 'Total Sugars ≤ Carbohydrates',
      status: ok ? 'pass' : 'warning',
      message: ok
        ? `Consistent (${n.totalSugarsG} g sugars within ${n.carbohydratesG} g carbs).`
        : `Total sugars (${n.totalSugarsG} g) exceed carbohydrates (${n.carbohydratesG} g) — review label values.`,
    });
  }

  if (n.sodiumMg !== null && n.saltG !== null) {
    const expectedSalt = (n.sodiumMg / 1000) * 2.5;
    const diff = Math.abs(expectedSalt - n.saltG);
    checks.push({
      name: 'Salt vs. Sodium Conversion',
      status: diff <= 0.35 ? 'pass' : 'warning',
      message:
        diff <= 0.35
          ? `Consistent (${Math.round(n.sodiumMg)} mg sodium ≈ ${expectedSalt.toFixed(2)} g salt).`
          : `Sodium (${Math.round(n.sodiumMg)} mg) implies ~${expectedSalt.toFixed(2)} g salt, vs ${n.saltG} g extracted.`,
    });
  }

  return checks;
}

// ---------------------------------------------------------------------------
// Deterministic Nutri-Score 2023 Scoring Engine
// ---------------------------------------------------------------------------
function mapScoreToGrade(score: number, category: FoodCategory, isWater?: boolean): NutriGrade {
  if (category === 'beverages') {
    if (isWater) return 'A';
    if (score <= 2) return 'B';
    if (score <= 6) return 'C';
    return 'D';
  }
  if (category === 'fats_oils_nuts') {
    if (score <= -6) return 'A';
    if (score <= 2) return 'B';
    if (score <= 10) return 'C';
    return 'D';
  }
  // General food, dairy/cheese, cereals/grains, snacks, red meat products
  // Note: Classic Nutri-Score has A–E (where D=11..18, E>=19); Nutrigrade maps
  // cleanly to a 4-tier A/B/C/D consumer scale aligned with updated cutoffs:
  // A: ≤0 (better profile), B: 1–2 (generally good), C: 3–10 (limit frequency/portion), D: ≥11 (less favourable)
  if (score <= 0) return 'A';
  if (score <= 2) return 'B';
  if (score <= 10) return 'C';
  return 'D';
}

function gradeScalePosition(score: number, category: FoodCategory, isWater?: boolean): number {
  if (category === 'beverages' && isWater) return 8;
  const min = category === 'beverages' ? -2 : -10;
  const max = category === 'beverages' ? 14 : 24;
  const clamped = Math.max(min, Math.min(max, score));
  return Math.round(((clamped - min) / (max - min)) * 100);
}

// ---------------------------------------------------------------------------
// Nutrient Horizontal Scale Builder
// ---------------------------------------------------------------------------
function evaluateBand(value: number, bands: { label: string; min: number; max: number; tone: 'emerald' | 'lime' | 'amber' | 'red' }[]): {
  level: IndicatorLevel;
  levelLabel: string;
} {
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    if (value <= b.max || i === bands.length - 1) {
      const lbl = b.label.toLowerCase();
      if (lbl === 'good' || lbl === 'source' || (lbl === 'high' && b.tone === 'emerald')) {
        return { level: 'good', levelLabel: b.label };
      }
      if (lbl === 'low') return { level: 'low', levelLabel: b.label };
      if (lbl === 'moderate') return { level: 'moderate', levelLabel: b.label };
      return { level: 'high', levelLabel: b.label };
    }
  }
  return { level: 'moderate', levelLabel: 'Moderate' };
}

function buildIndicator(
  key: string,
  label: string,
  value: number | null,
  spec: (typeof SOLID_THRESHOLDS)[keyof typeof SOLID_THRESHOLDS],
  perLabel: string,
  shortTemplates: Record<string, string>,
  detailedExplanation: string,
  pointsImpact: number | null,
  isCalculated = false
): NutrientIndicator {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return {
      key,
      label,
      value: null,
      unit: spec.unit,
      perLabel,
      direction: spec.direction,
      level: 'unavailable',
      levelLabel: 'Unavailable',
      positionPercent: null,
      maxScale: spec.maxScale,
      bands: spec.bands,
      shortExplanation: 'Not declared or unreadable on the provided label.',
      detailedExplanation,
      thresholdBasis: spec.basis,
      pointsImpact: null,
      isCalculatedFromSaltOrSodium: false,
    };
  }

  const rounded = Number(value.toFixed(spec.unit === 'mg' ? 0 : value < 1 ? 2 : 1));
  const { level, levelLabel } = evaluateBand(rounded, spec.bands);
  const positionPercent = Math.max(2, Math.min(98, Math.round((rounded / spec.maxScale) * 100)));

  return {
    key,
    label,
    value: rounded,
    unit: spec.unit,
    perLabel,
    direction: spec.direction,
    level,
    levelLabel,
    positionPercent,
    maxScale: spec.maxScale,
    bands: spec.bands,
    shortExplanation: shortTemplates[levelLabel.toLowerCase()] || shortTemplates.default || `${levelLabel} ${label.toLowerCase()} level.`,
    detailedExplanation,
    thresholdBasis: spec.basis,
    pointsImpact,
    isCalculatedFromSaltOrSodium: isCalculated,
  };
}

// ---------------------------------------------------------------------------
// Extraction Confidence Calculation (transparent, separate from scoring validity)
// ---------------------------------------------------------------------------
function computeConfidence(
  extracted: ExtractedProductData,
  per100: NutritionValues,
  missingRequired: string[],
  consistencyChecks: ConsistencyCheck[]
): ConfidenceBreakdown {
  const coreFieldsPresent = [
    per100.energyKcal,
    per100.totalFatG,
    per100.saturatedFatG,
    per100.carbohydratesG,
    per100.totalSugarsG,
    per100.proteinG,
    per100.dietaryFibreG,
    per100.sodiumMg ?? per100.saltG,
  ].filter((v) => v !== null && v !== undefined).length;

  // 1. Nutrition completeness (0-40)
  const nutScore = Math.round((coreFieldsPresent / 8) * 40);

  // 2. Ingredient legibility (0-25)
  const ingLen = (extracted.ingredientsRaw || '').trim().length;
  const ingScore = ingLen >= 40 ? 25 : ingLen >= 15 ? 18 : ingLen >= 3 ? 10 : 0;

  // 3. Image quality / source reliability (0-20)
  let sourceScore = 16;
  if (extracted.imageQuality) {
    sourceScore = Math.round((Math.max(0, Math.min(100, extracted.imageQuality.clarityScore)) / 100) * 20);
  } else if (extracted.source === 'barcode_lookup') {
    sourceScore = 15; // Community DB entries vary slightly in freshness
  }

  // 4. Consistency & certainty (0-15)
  const warningCount = consistencyChecks.filter((c) => c.status === 'warning').length;
  const uncertaintyPenalty = Math.min(8, extracted.uncertainties.length * 2);
  const consistencyScore = Math.max(0, 15 - warningCount * 4 - uncertaintyPenalty);

  const missingPenalty = missingRequired.length > 0 ? Math.min(15, missingRequired.length * 4) : 0;
  const overall = Math.max(0, Math.min(100, nutScore + ingScore + sourceScore + consistencyScore - missingPenalty));

  const band: 'high' | 'moderate' | 'low' = overall >= 80 ? 'high' : overall >= 55 ? 'moderate' : 'low';
  const bandLabel = band === 'high' ? 'High extraction confidence' : band === 'moderate' ? 'Moderate extraction confidence' : 'Low extraction confidence';

  return {
    overallScore: overall,
    band,
    bandLabel,
    factors: [
      {
        name: 'Nutrition completeness',
        score: nutScore,
        maxScore: 40,
        note: `${coreFieldsPresent} of 8 key nutrition values available.`,
      },
      {
        name: 'Ingredients legibility',
        score: ingScore,
        maxScore: 25,
        note: ingScore >= 18 ? 'Readable ingredient list extracted.' : ingScore > 0 ? 'Partial or very short ingredient text.' : 'Ingredients list missing or unreadable.',
      },
      {
        name: extracted.source === 'barcode_lookup' ? 'Database record quality' : 'Image clarity',
        score: sourceScore,
        maxScore: 20,
        note:
          extracted.source === 'barcode_lookup'
            ? 'Retrieved from public product database; confirm against physical pack.'
            : `${extracted.imageQuality?.clarityScore ?? 80}/100 visual readability assessment.`,
      },
      {
        name: 'Cross-field consistency',
        score: consistencyScore,
        maxScore: 15,
        note:
          warningCount === 0
            ? 'Available numbers pass internal sanity checks.'
            : `${warningCount} consistency warning(s) flagged — please review values.`,
      },
    ],
    disclaimer:
      'Confidence measures how reliably label text and numbers were extracted — NOT the scientific certainty of the grading methodology or medical advice.',
  };
}

// ---------------------------------------------------------------------------
// Main Public Function: Analyze Product (100% Deterministic!)
// ---------------------------------------------------------------------------
export function analyzeProductData(
  extracted: ExtractedProductData,
  extraGlossary: GlossaryEntry[] = []
): AnalysisResult {
  const { per100, normalizedFromServing, basisUnit, basisKey } = resolvePer100(extracted);
  const perLabel = `per ${basisUnit}`;
  const isBev = extracted.category === 'beverages';
  const thresholds = isBev ? BEVERAGE_THRESHOLDS : SOLID_THRESHOLDS;

  // Derive salt <-> sodium only when one is explicitly present (never fabricate from nothing!)
  let derivedSalt = per100.saltG;
  let derivedSodium = per100.sodiumMg;
  let saltCalculated = false;
  let sodiumCalculated = false;

  if (derivedSalt === null && derivedSodium !== null && Number.isFinite(derivedSodium)) {
    derivedSalt = Number(((derivedSodium / 1000) * 2.5).toFixed(3));
    saltCalculated = true;
  } else if (derivedSodium === null && derivedSalt !== null && Number.isFinite(derivedSalt)) {
    derivedSodium = Math.round((derivedSalt / 2.5) * 1000);
    sodiumCalculated = true;
  }

  const normalizedNutrition: NutritionValues = {
    ...per100,
    saltG: derivedSalt,
    sodiumMg: derivedSodium,
  };

  // Derive energy in kJ from kcal if kcal is present (exact physics factor 4.184)
  const energyKj =
    normalizedNutrition.energyKj !== null && normalizedNutrition.energyKj !== undefined
      ? normalizedNutrition.energyKj
      : normalizedNutrition.energyKcal !== null
      ? normalizedNutrition.energyKcal * 4.184
      : null;

  // Check mandatory fields required to produce a reliable A–D grade
  const missingRequired: string[] = [];
  if (energyKj === null) missingRequired.push('Energy (kcal or kJ)');
  if (normalizedNutrition.totalSugarsG === null) missingRequired.push('Total sugars');
  if (!isBev && normalizedNutrition.saturatedFatG === null) missingRequired.push('Saturated fat');
  if (!isBev && derivedSalt === null) missingRequired.push('Sodium or salt');

  const ingredientsList =
    extracted.ingredientsList && extracted.ingredientsList.length > 0
      ? extracted.ingredientsList
      : splitIngredientsList(extracted.ingredientsRaw);

  const consistencyChecks = runConsistencyChecks(normalizedNutrition, basisUnit);
  const confidence = computeConfidence(extracted, normalizedNutrition, missingRequired, consistencyChecks);

  // Build deterministic Nutri-Score 2023 breakdown
  let scoreBreakdown: ScoreBreakdown;
  let overallGrade: NutriGrade = 'INSUFFICIENT';
  let gradePos: number | null = null;
  let sugarPts: number | null = null;
  let satFatPts: number | null = null;
  let saltPts: number | null = null;
  let fibrePts: number | null = null;
  let proteinPts: number | null = null;

  const isPlainWater =
    Boolean(extracted.isWater) ||
    (isBev && (energyKj ?? 0) === 0 && (normalizedNutrition.totalSugarsG ?? 0) === 0 && /water/i.test(extracted.productName || '') && !/sweet|flavou?r|cola|soda|juice/i.test(extracted.productName || ''));

  const canGrade = isPlainWater || missingRequired.length === 0;

  if (!canGrade) {
    scoreBreakdown = {
      algorithm: 'Nutri-Score 2023 adapted (with FSSAI/WHO nutrient indicators)',
      categoryUsed: extracted.category,
      categoryLabel: CATEGORY_LABELS[extracted.category],
      basisUsed: basisKey,
      normalizedFromServing,
      negativePoints: null,
      positivePoints: null,
      proteinIncluded: false,
      proteinExclusionReason: null,
      finalScore: null,
      components: [],
      missingRequiredForGrade: missingRequired,
    };
  } else if (isPlainWater) {
    overallGrade = 'A';
    gradePos = 8;
    scoreBreakdown = {
      algorithm: 'Nutri-Score 2023 (Beverages — Plain Water rule)',
      categoryUsed: 'beverages',
      categoryLabel: CATEGORY_LABELS.beverages,
      basisUsed: basisKey,
      normalizedFromServing,
      negativePoints: 0,
      positivePoints: 0,
      proteinIncluded: false,
      proteinExclusionReason: 'Plain water receives Grade A by default under beverage rules.',
      finalScore: 0,
      components: [{ name: 'Plain Water', kind: 'note', value: '0 kcal / 0 g sugar', points: 0, maxPoints: 0 }],
      missingRequiredForGrade: [],
    };
  } else if (isBev) {
    const ePts = stepPoints(energyKj!, BEV_ENERGY_KJ_CUTOFFS);
    sugarPts = stepPoints(normalizedNutrition.totalSugarsG!, BEV_SUGAR_CUTOFFS);
    const satPts = normalizedNutrition.saturatedFatG !== null ? stepPoints(normalizedNutrition.saturatedFatG, SOLID_SATFAT_CUTOFFS) : 0;
    satFatPts = normalizedNutrition.saturatedFatG !== null ? satPts : null;
    const sPts = derivedSalt !== null ? stepPoints(derivedSalt, SOLID_SALT_CUTOFFS) : 0;
    saltPts = derivedSalt !== null ? sPts : null;
    const hasSweetener =
      extracted.nonSugarSweetenerPresent ||
      /\b(sucralose|aspartame|acesulfame|saccharin|steviol|ins\s*950|ins\s*951|ins\s*954|ins\s*955)\b/i.test(
        extracted.ingredientsRaw || ingredientsList.join(' ')
      );
    const sweetenerPts = hasSweetener ? 4 : 0;
    const nTotal = ePts + sugarPts + satPts + sPts + sweetenerPts;

    const fPts = normalizedNutrition.dietaryFibreG !== null ? stepPoints(normalizedNutrition.dietaryFibreG, BEV_FIBRE_CUTOFFS) : 0;
    fibrePts = normalizedNutrition.dietaryFibreG !== null ? fPts : null;
    const pPts = normalizedNutrition.proteinG !== null ? stepPoints(normalizedNutrition.proteinG, BEV_PROTEIN_CUTOFFS) : 0;
    proteinPts = normalizedNutrition.proteinG !== null ? pPts : null;
    const fvlPts = extracted.fruitsVegLegumesPercent !== null ? fvlPointsBeverage(extracted.fruitsVegLegumesPercent) : 0;
    const pTotal = fPts + pPts + fvlPts;

    const finalScore = nTotal - pTotal;
    overallGrade = mapScoreToGrade(finalScore, 'beverages', false);
    gradePos = gradeScalePosition(finalScore, 'beverages', false);

    const components: ScoreBreakdown['components'] = [
      { name: 'Energy', kind: 'negative', value: `${Math.round(energyKj!)} kJ (${Math.round(normalizedNutrition.energyKcal ?? energyKj! / 4.184)} kcal)`, points: ePts, maxPoints: 10 },
      { name: 'Total sugars', kind: 'negative', value: `${normalizedNutrition.totalSugarsG} g`, points: sugarPts, maxPoints: 10 },
    ];
    if (satPts > 0 || normalizedNutrition.saturatedFatG !== null) {
      components.push({ name: 'Saturated fat', kind: 'negative', value: `${normalizedNutrition.saturatedFatG ?? 'N/A'} g`, points: satPts, maxPoints: 10 });
    }
    if (sPts > 0 || derivedSalt !== null) {
      components.push({ name: 'Salt', kind: 'negative', value: `${derivedSalt?.toFixed(2) ?? 'N/A'} g`, points: sPts, maxPoints: 20 });
    }
    if (hasSweetener) {
      components.push({ name: 'Non-sugar sweetener', kind: 'negative', value: 'Detected', points: 4, maxPoints: 4 });
    }
    components.push({ name: 'Dietary fibre', kind: 'positive', value: normalizedNutrition.dietaryFibreG !== null ? `${normalizedNutrition.dietaryFibreG} g` : 'Not declared', points: fPts, maxPoints: 5 });
    components.push({ name: 'Protein', kind: 'positive', value: normalizedNutrition.proteinG !== null ? `${normalizedNutrition.proteinG} g` : 'Not declared', points: pPts, maxPoints: 7 });
    if (extracted.fruitsVegLegumesPercent !== null) {
      components.push({ name: 'Fruit / veg / legumes', kind: 'positive', value: `${extracted.fruitsVegLegumesPercent}%`, points: fvlPts, maxPoints: 6 });
    }

    scoreBreakdown = {
      algorithm: 'Nutri-Score 2023 (Beverages)',
      categoryUsed: extracted.category,
      categoryLabel: CATEGORY_LABELS[extracted.category],
      basisUsed: basisKey,
      normalizedFromServing,
      negativePoints: nTotal,
      positivePoints: pTotal,
      proteinIncluded: true,
      proteinExclusionReason: null,
      finalScore,
      components,
      missingRequiredForGrade: [],
    };
  } else {
    // Solid foods (general, dairy/cheese, cereals/grains, snacks, fats/oils/nuts, red meat)
    const ePts = stepPoints(energyKj!, SOLID_ENERGY_KJ_CUTOFFS);
    sugarPts = stepPoints(normalizedNutrition.totalSugarsG!, SOLID_SUGAR_CUTOFFS);
    satFatPts = stepPoints(normalizedNutrition.saturatedFatG!, SOLID_SATFAT_CUTOFFS);
    saltPts = stepPoints(derivedSalt!, SOLID_SALT_CUTOFFS);
    const nTotal = ePts + sugarPts + satFatPts + saltPts;

    const fPts = normalizedNutrition.dietaryFibreG !== null ? stepPoints(normalizedNutrition.dietaryFibreG, SOLID_FIBRE_CUTOFFS) : 0;
    fibrePts = normalizedNutrition.dietaryFibreG !== null ? fPts : null;
    const rawProteinPts = normalizedNutrition.proteinG !== null ? stepPoints(normalizedNutrition.proteinG, SOLID_PROTEIN_CUTOFFS) : 0;
    const cappedProteinPts = extracted.category === 'red_meat_products' ? Math.min(2, rawProteinPts) : rawProteinPts;
    const fvlPts = extracted.fruitsVegLegumesPercent !== null ? fvlPointsSolid(extracted.fruitsVegLegumesPercent) : 0;

    // Nutri-Score 2023 protein cap rule: when negative points ≥ 11 (and FVL < 5, not cheese), protein is excluded from positive points
    const excludeProtein = nTotal >= 11 && fvlPts < 5 && extracted.category !== 'dairy_cheese';
    const effectiveProteinPts = excludeProtein ? 0 : cappedProteinPts;
    proteinPts = normalizedNutrition.proteinG !== null ? effectiveProteinPts : null;

    const pTotal = fPts + fvlPts + effectiveProteinPts;
    const finalScore = nTotal - pTotal;

    overallGrade = mapScoreToGrade(finalScore, extracted.category, false);
    gradePos = gradeScalePosition(finalScore, extracted.category, false);

    const components: ScoreBreakdown['components'] = [
      { name: 'Energy', kind: 'negative', value: `${Math.round(energyKj!)} kJ (${Math.round(normalizedNutrition.energyKcal ?? energyKj! / 4.184)} kcal)`, points: ePts, maxPoints: 10 },
      { name: 'Total sugars', kind: 'negative', value: `${normalizedNutrition.totalSugarsG} g`, points: sugarPts, maxPoints: 15 },
      { name: 'Saturated fat', kind: 'negative', value: `${normalizedNutrition.saturatedFatG} g`, points: satFatPts, maxPoints: 10 },
      { name: 'Salt', kind: 'negative', value: `${derivedSalt!.toFixed(2)} g`, points: saltPts, maxPoints: 20 },
      { name: 'Dietary fibre', kind: 'positive', value: normalizedNutrition.dietaryFibreG !== null ? `${normalizedNutrition.dietaryFibreG} g` : 'Not declared', points: fPts, maxPoints: 5 },
      {
        name: 'Protein',
        kind: 'positive',
        value: normalizedNutrition.proteinG !== null ? `${normalizedNutrition.proteinG} g` : 'Not declared',
        points: effectiveProteinPts,
        maxPoints: extracted.category === 'red_meat_products' ? 2 : 7,
      },
    ];
    if (extracted.fruitsVegLegumesPercent !== null) {
      components.push({ name: 'Fruit / veg / legumes', kind: 'positive', value: `${extracted.fruitsVegLegumesPercent}%`, points: fvlPts, maxPoints: 5 });
    }

    scoreBreakdown = {
      algorithm: 'Nutri-Score 2023 (Solid Foods, mapped to Nutrigrade A–D)',
      categoryUsed: extracted.category,
      categoryLabel: CATEGORY_LABELS[extracted.category],
      basisUsed: basisKey,
      normalizedFromServing,
      negativePoints: nTotal,
      positivePoints: pTotal,
      proteinIncluded: !excludeProtein,
      proteinExclusionReason: excludeProtein
        ? 'Under Nutri-Score 2023 rules, protein points are excluded when negative points reach 11 or more (unless fruit/veg/legumes exceed 80%). This prevents high protein from masking high sugar, saturated fat, or salt.'
        : null,
      finalScore,
      components,
      missingRequiredForGrade: [],
    };
  }

  // Build Horizontal Visual Nutrition Indicators
  const indicators: NutrientIndicator[] = [
    buildIndicator(
      'totalSugarsG',
      'Total Sugars',
      normalizedNutrition.totalSugarsG,
      thresholds.totalSugarsG,
      perLabel,
      {
        low: `Low sugar content per ${basisUnit}.`,
        moderate: `Moderate sugar content — be mindful of serving size.`,
        high: `High sugar content per ${basisUnit}; consider occasional consumption.`,
      },
      'Includes both naturally occurring sugars (from fruit or milk) and added sugars. WHO recommends limiting free sugars to less than 10% of daily energy intake.',
      sugarPts !== null ? -sugarPts : null
    ),
    buildIndicator(
      'saturatedFatG',
      'Saturated Fat',
      normalizedNutrition.saturatedFatG,
      thresholds.saturatedFatG,
      perLabel,
      {
        low: `Low saturated fat per ${basisUnit}.`,
        moderate: `Moderate saturated fat level for this category.`,
        high: `High saturated fat per ${basisUnit}; WHO recommends keeping below 10% of daily energy.`,
      },
      'Saturated fats (common in palm oil, butter, ghee, and fatty meats) can raise LDL cholesterol when consumed in excess.',
      satFatPts !== null ? -satFatPts : null
    ),
    buildIndicator(
      'saltG',
      'Salt (Sodium Equivalent)',
      derivedSalt,
      thresholds.saltG,
      perLabel,
      {
        low: `Low salt content per ${basisUnit}.`,
        moderate: `Moderate salt level — check serving size if eating several portions.`,
        high: `High salt content per ${basisUnit}. WHO advises <5 g salt/day for adults.`,
      },
      'Sodium is converted to salt using Salt (g) = Sodium (mg) ÷ 1000 × 2.5 when only one value is printed on the label.',
      saltPts !== null ? -saltPts : null,
      saltCalculated
    ),
    buildIndicator(
      'totalFatG',
      'Total Fat',
      normalizedNutrition.totalFatG,
      thresholds.totalFatG,
      perLabel,
      {
        low: `Low total fat per ${basisUnit}.`,
        moderate: `Moderate fat content.`,
        high: `High total fat per ${basisUnit} — increases calorie density.`,
      },
      'Total fat combines unsaturated fats (often beneficial) with saturated and trans fats. Always interpret alongside saturated fat.',
      null
    ),
    buildIndicator(
      'dietaryFibreG',
      'Dietary Fibre',
      normalizedNutrition.dietaryFibreG,
      thresholds.dietaryFibreG,
      perLabel,
      {
        low: `Low dietary fibre per ${basisUnit}.`,
        source: `Good source of dietary fibre.`,
        high: `High dietary fibre content — supports satiety and digestive health.`,
      },
      'Higher dietary fibre generally supports gut health, blood sugar stability, and fullness. ICMR-NIN recommends ~30 g fibre/day for adults.',
      fibrePts
    ),
    buildIndicator(
      'proteinG',
      'Protein',
      normalizedNutrition.proteinG,
      thresholds.proteinG,
      perLabel,
      {
        low: `Low protein per ${basisUnit}.`,
        moderate: `Moderate protein contribution.`,
        good: `Good protein content per ${basisUnit}.`,
      },
      'Protein supports muscle maintenance and satiety. Note: in Nutri-Score 2023, high protein alone cannot offset excessive sugar, salt, or saturated fat.',
      proteinPts
    ),
  ];

  // Include Added Sugars indicator only if explicitly printed on label (common on modern FSSAI Indian labels!)
  if (normalizedNutrition.addedSugarsG !== null && normalizedNutrition.addedSugarsG !== undefined) {
    indicators.splice(
      1,
      0,
      buildIndicator(
        'addedSugarsG',
        'Added Sugars',
        normalizedNutrition.addedSugarsG,
        thresholds.addedSugarsG,
        perLabel,
        {
          low: `Low added sugar per ${basisUnit}.`,
          moderate: `Moderate added sugars — check portion frequency.`,
          high: `High added sugars — contributes free sugars without fibre.`,
        },
        'Indian FSSAI labels separately declare Added Sugars, distinct from naturally occurring sugars in milk or whole fruit.',
        null
      )
    );
  }

  // Include Sodium (mg) if user wants exact mg context (marked calculated if derived from salt)
  if (derivedSodium !== null && sodiumCalculated) {
    indicators.push(
      buildIndicator(
        'sodiumMg',
        'Sodium (est. from salt)',
        derivedSodium,
        thresholds.sodiumMg,
        perLabel,
        {
          low: 'Low estimated sodium.',
          moderate: 'Moderate estimated sodium.',
          high: 'High estimated sodium.',
        },
        'Estimated from declared salt using Sodium (mg) = Salt (g) × 400.',
        null,
        true
      )
    );
  }

  // Separate NOVA processing classification (never alters A–D grade!)
  const nova = classifyNova(ingredientsList, extracted.ingredientsRaw, extracted.category);

  // Allergen alerts & ingredient observations
  const alerts = detectAlerts(
    extracted.ingredientsRaw,
    ingredientsList,
    extracted.allergensDeclared || [],
    extracted.mayContainAllergens || [],
    ingredientsList.slice(0, 3)
  );

  // Marketing Claims vs Label Reality
  const claimsEvaluations = evaluateMarketingClaims(
    extracted.marketingClaims || [],
    normalizedNutrition,
    extracted.ingredientsRaw,
    ingredientsList,
    extracted.category
  );

  // Ingredient Decoder
  const decodedIngredients = decodeIngredients(ingredientsList, extraGlossary);

  // Clear, explainable human-readable summary
  const highConcerns = indicators
    .filter((i) => i.direction === 'lower_is_better' && i.level === 'high')
    .map((i) => i.label.toLowerCase().replace(' (sodium equivalent)', ''));
  const goodHighlights = indicators
    .filter((i) => i.direction === 'higher_is_better' && i.level === 'good')
    .map((i) => i.label.toLowerCase());

  let shortExplanation: string;
  let detailedExplanation: string;

  if (overallGrade === 'INSUFFICIENT') {
    shortExplanation = `Missing essential values (${missingRequired.join(', ')}) needed to calculate a reliable grade.`;
    detailedExplanation =
      'Nutrigrade refuses to guess missing nutrients as zero. You can upload a clearer label photo or fill in the missing values using the review editor below to generate the grade.';
  } else if (isPlainWater) {
    shortExplanation = 'Plain water provides hydration with zero calories, sugars, or sodium.';
    detailedExplanation = 'Under Nutri-Score 2023 beverage guidelines, plain unsweetened water automatically receives Grade A.';
  } else {
    const baseText = GRADE_META[overallGrade].label;
    const parts: string[] = [];
    if (highConcerns.length > 0) parts.push(`higher ${highConcerns.join(' and ')}`);
    if (goodHighlights.length > 0) parts.push(`notable ${goodHighlights.join(' and ')}`);
    shortExplanation =
      parts.length > 0
        ? `${baseText}, with ${parts.join(', ')}.`
        : `${baseText} based on its balance of energy, sugars, saturated fat, salt, fibre, and protein.`;

    detailedExplanation = `${baseText} (Nutri-Score 2023 score: ${scoreBreakdown.finalScore}, with ${scoreBreakdown.negativePoints} negative and ${scoreBreakdown.positivePoints} positive points per ${basisUnit}). This grade reflects nutritional profile only — not food safety or medical suitability.`;
  }

  const limitations: string[] = [
    'This grade reflects overall nutritional profile per 100 g/ml and is not a medical diagnosis or food safety certification.',
    'Individual dietary needs vary (for example, athletes, infants, people with diabetes, kidney conditions, or food allergies).',
  ];
  if (normalizedFromServing) {
    limitations.push(
      `Nutrition values were normalized from per-serving (${extracted.servingSizeText || `${extracted.servingSizeValue} ${extracted.servingSizeUnit}`}) to per ${basisUnit}.`
    );
  }
  if (extracted.fruitsVegLegumesPercent === null) {
    limitations.push('Exact fruit, vegetable, or legume percentage was not stated on the label, so 0 positive points were assigned for that component.');
  }
  if (extracted.nutritionPer100.dietaryFibreG === null) {
    limitations.push('Dietary fibre was not declared on the label; no fibre credit could be calculated.');
  }

  return {
    engineVersion: ENGINE_VERSION,
    analyzedAt: new Date().toISOString(),
    overallGrade,
    gradeLabel: GRADE_META[overallGrade].label,
    shortExplanation,
    detailedExplanation,
    gradeScalePosition: gradePos,
    basisUnit,
    nutritionPer100: normalizedNutrition,
    nutritionPerServing: extracted.nutritionPerServing,
    servingSizeText: extracted.servingSizeText,
    scoreBreakdown,
    nutrientIndicators: indicators,
    nova,
    alerts,
    claimsEvaluations,
    decodedIngredients,
    confidence,
    consistencyChecks,
    limitations,
    extractedSummary: {
      dataSource: extracted.source,
      sourceUrl: extracted.sourceUrl,
      userCorrected: Boolean(extracted.userCorrected),
      uncertainties: extracted.uncertainties || [],
      missingFields: missingRequired.length > 0 ? missingRequired : extracted.missingFields || [],
    },
  };
}
