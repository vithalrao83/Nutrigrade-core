import type { FoodCategory, ScaleBand } from './types';

export interface NutrientThresholdSpec {
  unit: string;
  maxScale: number;
  direction: 'lower_is_better' | 'higher_is_better';
  bands: ScaleBand[];
  basis: string;
}

/**
 * Threshold bands aligned with established consumer nutrition profiling:
 * - Solids (per 100 g): UK FSA / WHO front-of-pack traffic-light reference bands
 *   and FSSAI / ICMR-NIN dietary guidance.
 * - Beverages (per 100 ml): Scaled beverage reference bands (~50% of solid cutoffs
 *   for sugars/fats, aligned with UK FSA & WHO free sugar guidelines).
 */
export const SOLID_THRESHOLDS: Record<
  'totalSugarsG' | 'addedSugarsG' | 'totalFatG' | 'saturatedFatG' | 'saltG' | 'sodiumMg' | 'dietaryFibreG' | 'proteinG',
  NutrientThresholdSpec
> = {
  totalSugarsG: {
    unit: 'g',
    maxScale: 30,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 5, tone: 'emerald' },
      { label: 'Moderate', min: 5, max: 22.5, tone: 'amber' },
      { label: 'High', min: 22.5, max: 30, tone: 'red' },
    ],
    basis: 'UK FSA / Codex nutrition claim bands (≤5 g/100 g Low; >22.5 g/100 g High)',
  },
  addedSugarsG: {
    unit: 'g',
    maxScale: 25,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 5, tone: 'emerald' },
      { label: 'Moderate', min: 5, max: 15, tone: 'amber' },
      { label: 'High', min: 15, max: 25, tone: 'red' },
    ],
    basis: 'WHO free sugars guideline & FSSAI HFSS reference (<10% daily energy)',
  },
  totalFatG: {
    unit: 'g',
    maxScale: 30,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 3, tone: 'emerald' },
      { label: 'Moderate', min: 3, max: 17.5, tone: 'amber' },
      { label: 'High', min: 17.5, max: 30, tone: 'red' },
    ],
    basis: 'UK FSA / FSSAI claim criteria (≤3 g/100 g Low; >17.5 g/100 g High)',
  },
  saturatedFatG: {
    unit: 'g',
    maxScale: 10,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 1.5, tone: 'emerald' },
      { label: 'Moderate', min: 1.5, max: 5, tone: 'amber' },
      { label: 'High', min: 5, max: 10, tone: 'red' },
    ],
    basis: 'UK FSA / Codex bands (≤1.5 g/100 g Low; >5 g/100 g High)',
  },
  saltG: {
    unit: 'g',
    maxScale: 2.5,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 0.3, tone: 'emerald' },
      { label: 'Moderate', min: 0.3, max: 1.5, tone: 'amber' },
      { label: 'High', min: 1.5, max: 2.5, tone: 'red' },
    ],
    basis: 'UK FSA / WHO daily limit of 5 g salt (≤0.3 g/100 g Low; >1.5 g/100 g High)',
  },
  sodiumMg: {
    unit: 'mg',
    maxScale: 1000,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 120, tone: 'emerald' },
      { label: 'Moderate', min: 120, max: 600, tone: 'amber' },
      { label: 'High', min: 600, max: 1000, tone: 'red' },
    ],
    basis: 'Codex / FSSAI claim bands (≤120 mg/100 g Low; >600 mg/100 g High)',
  },
  dietaryFibreG: {
    unit: 'g',
    maxScale: 10,
    direction: 'higher_is_better',
    bands: [
      { label: 'Low', min: 0, max: 3, tone: 'amber' },
      { label: 'Source', min: 3, max: 6, tone: 'lime' },
      { label: 'High', min: 6, max: 10, tone: 'emerald' },
    ],
    basis: 'FSSAI / Codex nutrition claim criteria (≥3 g Source; ≥6 g High fibre)',
  },
  proteinG: {
    unit: 'g',
    maxScale: 20,
    direction: 'higher_is_better',
    bands: [
      { label: 'Low', min: 0, max: 5, tone: 'amber' },
      { label: 'Moderate', min: 5, max: 10, tone: 'lime' },
      { label: 'Good', min: 10, max: 20, tone: 'emerald' },
    ],
    basis: 'FSSAI protein reference criteria (~10 g/100 g solid = high protein context)',
  },
};

export const BEVERAGE_THRESHOLDS: typeof SOLID_THRESHOLDS = {
  totalSugarsG: {
    unit: 'g',
    maxScale: 15,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 2.5, tone: 'emerald' },
      { label: 'Moderate', min: 2.5, max: 11.25, tone: 'amber' },
      { label: 'High', min: 11.25, max: 15, tone: 'red' },
    ],
    basis: 'UK FSA / Codex beverage bands (≤2.5 g/100 ml Low; >11.25 g/100 ml High)',
  },
  addedSugarsG: {
    unit: 'g',
    maxScale: 14,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 2.5, tone: 'emerald' },
      { label: 'Moderate', min: 2.5, max: 8, tone: 'amber' },
      { label: 'High', min: 8, max: 14, tone: 'red' },
    ],
    basis: 'WHO free sugars guidance & Nutri-Score 2023 beverage tiers',
  },
  totalFatG: {
    unit: 'g',
    maxScale: 12,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 1.5, tone: 'emerald' },
      { label: 'Moderate', min: 1.5, max: 8.75, tone: 'amber' },
      { label: 'High', min: 8.75, max: 12, tone: 'red' },
    ],
    basis: 'UK FSA beverage bands (≤1.5 g/100 ml Low; >8.75 g/100 ml High)',
  },
  saturatedFatG: {
    unit: 'g',
    maxScale: 4,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 0.75, tone: 'emerald' },
      { label: 'Moderate', min: 0.75, max: 2.5, tone: 'amber' },
      { label: 'High', min: 2.5, max: 4, tone: 'red' },
    ],
    basis: 'UK FSA beverage bands (≤0.75 g/100 ml Low; >2.5 g/100 ml High)',
  },
  saltG: {
    unit: 'g',
    maxScale: 1.2,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 0.3, tone: 'emerald' },
      { label: 'Moderate', min: 0.3, max: 0.75, tone: 'amber' },
      { label: 'High', min: 0.75, max: 1.2, tone: 'red' },
    ],
    basis: 'UK FSA beverage salt bands (≤0.3 g/100 ml Low; >0.75 g/100 ml High)',
  },
  sodiumMg: {
    unit: 'mg',
    maxScale: 500,
    direction: 'lower_is_better',
    bands: [
      { label: 'Low', min: 0, max: 120, tone: 'emerald' },
      { label: 'Moderate', min: 120, max: 300, tone: 'amber' },
      { label: 'High', min: 300, max: 500, tone: 'red' },
    ],
    basis: 'Codex beverage sodium bands (≤120 mg/100 ml Low; >300 mg/100 ml High)',
  },
  dietaryFibreG: {
    unit: 'g',
    maxScale: 5,
    direction: 'higher_is_better',
    bands: [
      { label: 'Low', min: 0, max: 1.5, tone: 'amber' },
      { label: 'Source', min: 1.5, max: 3, tone: 'lime' },
      { label: 'High', min: 3, max: 5, tone: 'emerald' },
    ],
    basis: 'Codex / EU beverage fibre reference (≥1.5 g Source; ≥3 g High per 100 ml)',
  },
  proteinG: {
    unit: 'g',
    maxScale: 10,
    direction: 'higher_is_better',
    bands: [
      { label: 'Low', min: 0, max: 2.5, tone: 'amber' },
      { label: 'Moderate', min: 2.5, max: 5, tone: 'lime' },
      { label: 'Good', min: 5, max: 10, tone: 'emerald' },
    ],
    basis: 'FSSAI beverage protein reference (~5 g/100 ml = high protein drink context)',
  },
};

export const CATEGORY_LABELS: Record<FoodCategory, string> = {
  general_food: 'General Packaged Food',
  beverages: 'Beverages',
  fats_oils_nuts: 'Fats, Oils, Nuts & Seeds',
  dairy_cheese: 'Cheese & Dairy',
  red_meat_products: 'Red Meat Products',
  cereals_grains: 'Cereals, Breads & Grains',
  snacks_confectionery: 'Snacks & Confectionery',
  baby_infant: 'Infant & Baby Food',
};
