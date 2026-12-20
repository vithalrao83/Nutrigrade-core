export type FoodCategory =
  | 'general_food'
  | 'beverages'
  | 'fats_oils_nuts'
  | 'dairy_cheese'
  | 'red_meat_products'
  | 'cereals_grains'
  | 'snacks_confectionery'
  | 'baby_infant';

export type NutritionBasis = 'per_100g' | 'per_100ml' | 'per_serving' | 'unknown';

export type NutriGrade = 'A' | 'B' | 'C' | 'D' | 'INSUFFICIENT';

export type ImageSourceType =
  | 'catalog'
  | 'open_food_facts'
  | 'manufacturer'
  | 'user_uploaded'
  | 'placeholder';

export interface NutritionValues {
  energyKcal: number | null;
  energyKj?: number | null;
  totalFatG: number | null;
  saturatedFatG: number | null;
  transFatG?: number | null;
  carbohydratesG: number | null;
  totalSugarsG: number | null;
  addedSugarsG?: number | null;
  dietaryFibreG: number | null;
  proteinG: number | null;
  sodiumMg: number | null;
  saltG: number | null;
  cholesterolMg?: number | null;
  calciumMg?: number | null;
  ironMg?: number | null;
  potassiumMg?: number | null;
}

export interface NutrientUncertainty {
  field: keyof NutritionValues;
  reason: string;
}

export interface ImageQualityReport {
  overallReadable: boolean;
  clarityScore: number; // 0-100
  issues: string[];
  guidance?: string;
}

export interface ExtractedProductData {
  productName: string | null;
  brand: string | null;
  variant: string | null;
  barcode: string | null;
  category: FoodCategory;
  isWater?: boolean;
  ingredientsRaw: string | null;
  ingredientsList: string[];
  allergensDeclared: string[];
  mayContainAllergens: string[];
  marketingClaims: string[];
  nutritionBasis: NutritionBasis;
  servingSizeText: string | null;
  servingSizeValue: number | null; // numeric grams or ml if clearly printed
  servingSizeUnit: 'g' | 'ml' | null;
  nutritionPer100: NutritionValues;
  nutritionPerServing: NutritionValues | null;
  fruitsVegLegumesPercent: number | null;
  nonSugarSweetenerPresent?: boolean;
  uncertainties: string[];
  missingFields: string[];
  imageQuality?: ImageQualityReport;
  source: 'label_ai' | 'barcode_lookup' | 'hybrid';
  sourceUrl?: string | null;
  productImageUrl?: string | null;
  imageSource?: ImageSourceType;
  userCorrected?: boolean;
}

export type IndicatorLevel = 'low' | 'moderate' | 'high' | 'good' | 'unavailable';

export interface ScaleBand {
  label: string;
  min: number;
  max: number;
  tone: 'emerald' | 'lime' | 'amber' | 'red';
}

export interface NutrientIndicator {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  perLabel: string; // e.g. "per 100 g"
  direction: 'lower_is_better' | 'higher_is_better';
  level: IndicatorLevel;
  levelLabel: string; // "Low", "Moderate", "High", "Good", "Unavailable"
  positionPercent: number | null; // 0-100 clamped position on horizontal scale
  maxScale: number;
  bands: ScaleBand[];
  shortExplanation: string;
  detailedExplanation: string;
  thresholdBasis: string;
  pointsImpact: number | null; // contribution to scoring engine (if part of grade)
  isCalculatedFromSaltOrSodium?: boolean;
}

export interface NovaResult {
  group: 1 | 2 | 3 | 4 | null;
  label: string;
  shortDescription: string;
  detailedDescription: string;
  markersFound: string[];
  confidenceNote: string;
}

export interface IngredientAlert {
  id: string;
  type: 'allergen_declared' | 'allergen_may_contain' | 'ingredient_observation' | 'regulatory_note';
  severity: 'high' | 'moderate' | 'info';
  title: string;
  detail: string;
  matchedTerm: string;
  sourceRef?: string;
}

export type ClaimVerdict = 'supported' | 'qualified' | 'examine_closely' | 'insufficient_data';

export interface ClaimEvaluation {
  claim: string;
  verdict: ClaimVerdict;
  verdictLabel: string;
  summary: string;
  evidence: string;
  limitationNote?: string;
}

export interface ConfidenceBreakdown {
  overallScore: number; // 0-100
  band: 'high' | 'moderate' | 'low';
  bandLabel: string;
  factors: Array<{
    name: string;
    score: number;
    maxScore: number;
    note: string;
  }>;
  disclaimer: string;
}

export interface DecodedIngredient {
  rawName: string;
  canonicalName: string;
  matchedFromGlossary: boolean;
  insCode: string | null;
  category: string;
  summary: string;
  purpose: string;
  nutritionNotes: string | null;
  considerations: string | null;
  novaMarker: 1 | 2 | 3 | 4 | null;
  sourceRef: string | null;
}

export interface ScoreBreakdown {
  algorithm: string;
  categoryUsed: FoodCategory;
  categoryLabel: string;
  basisUsed: 'per_100g' | 'per_100ml';
  normalizedFromServing: boolean;
  negativePoints: number | null;
  positivePoints: number | null;
  proteinIncluded: boolean;
  proteinExclusionReason: string | null;
  finalScore: number | null;
  components: Array<{
    name: string;
    kind: 'negative' | 'positive' | 'note';
    value: string;
    points: number;
    maxPoints: number;
  }>;
  missingRequiredForGrade: string[];
}

export interface ConsistencyCheck {
  name: string;
  status: 'pass' | 'warning' | 'skipped';
  message: string;
}

export interface AnalysisResult {
  engineVersion: string;
  analyzedAt: string;
  overallGrade: NutriGrade;
  gradeLabel: string;
  shortExplanation: string;
  detailedExplanation: string;
  gradeScalePosition: number | null; // 0 (best A) to 100 (D) for visual scale indicator
  basisUnit: '100 g' | '100 ml';
  nutritionPer100: NutritionValues;
  nutritionPerServing: NutritionValues | null;
  servingSizeText: string | null;
  scoreBreakdown: ScoreBreakdown;
  nutrientIndicators: NutrientIndicator[];
  nova: NovaResult;
  alerts: IngredientAlert[];
  claimsEvaluations: ClaimEvaluation[];
  decodedIngredients: DecodedIngredient[];
  confidence: ConfidenceBreakdown;
  consistencyChecks: ConsistencyCheck[];
  limitations: string[];
  extractedSummary: {
    dataSource: ExtractedProductData['source'];
    sourceUrl?: string | null;
    userCorrected: boolean;
    uncertainties: string[];
    missingFields: string[];
  };
}
