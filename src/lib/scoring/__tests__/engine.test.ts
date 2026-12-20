import { describe, expect, it } from 'vitest';
import { analyzeProductData } from '../engine';
import type { ExtractedProductData } from '../types';

const emptyNutrition = {
  energyKcal: null,
  totalFatG: null,
  saturatedFatG: null,
  carbohydratesG: null,
  totalSugarsG: null,
  dietaryFibreG: null,
  proteinG: null,
  sodiumMg: null,
  saltG: null,
};

function makeProduct(overrides: Partial<ExtractedProductData>): ExtractedProductData {
  return {
    productName: 'Test Product',
    brand: 'Test Brand',
    variant: null,
    barcode: null,
    category: 'general_food',
    ingredientsRaw: 'Whole grain oats',
    ingredientsList: ['Whole grain oats'],
    allergensDeclared: [],
    mayContainAllergens: [],
    marketingClaims: [],
    nutritionBasis: 'per_100g',
    servingSizeText: '40 g',
    servingSizeValue: 40,
    servingSizeUnit: 'g',
    nutritionPer100: { ...emptyNutrition },
    nutritionPerServing: null,
    fruitsVegLegumesPercent: null,
    uncertainties: [],
    missingFields: [],
    source: 'label_ai',
    ...overrides,
  };
}

describe('Nutrigrade Deterministic Scoring Engine', () => {
  it('grades plain rolled oats as A with NOVA 1', () => {
    const res = analyzeProductData(
      makeProduct({
        productName: 'Plain Rolled Oats',
        category: 'cereals_grains',
        ingredientsRaw: '100% Whole Grain Rolled Oats',
        ingredientsList: ['100% Whole Grain Rolled Oats'],
        nutritionPer100: {
          energyKcal: 375,
          totalFatG: 7.0,
          saturatedFatG: 1.3,
          carbohydratesG: 66.0,
          totalSugarsG: 1.0,
          dietaryFibreG: 10.0,
          proteinG: 13.0,
          sodiumMg: 5,
          saltG: null,
        },
        marketingClaims: ['High Fibre', 'High Protein'],
      })
    );

    expect(res.overallGrade).toBe('A');
    expect(res.nova.group).toBe(1);
    expect(res.claimsEvaluations.find((c) => c.claim === 'High Fibre')?.verdict).toBe('supported');
    expect(res.claimsEvaluations.find((c) => c.claim === 'High Protein')?.verdict).toBe('supported');
  });

  it('grades instant fried noodles as D and NOVA 4 with palm oil and flavour enhancer alerts', () => {
    const res = analyzeProductData(
      makeProduct({
        productName: 'Instant Masala Noodles',
        category: 'snacks_confectionery',
        ingredientsRaw:
          'Refined Wheat Flour (Maida), Palm Oil, Iodised Salt, Sugar, Flavour Enhancer (INS 627, INS 631), Stabilizer (INS 412), Antioxidant (TBHQ)',
        ingredientsList: [
          'Refined Wheat Flour (Maida)',
          'Palm Oil',
          'Iodised Salt',
          'Sugar',
          'Flavour Enhancer (INS 627, INS 631)',
          'Stabilizer (INS 412)',
          'Antioxidant (TBHQ)',
        ],
        nutritionPer100: {
          energyKcal: 430,
          totalFatG: 16.0,
          saturatedFatG: 7.5,
          carbohydratesG: 61.0,
          totalSugarsG: 3.0,
          dietaryFibreG: 2.5,
          proteinG: 8.2,
          sodiumMg: 1200,
          saltG: null,
        },
      })
    );

    expect(res.overallGrade).toBe('D');
    expect(res.gradeLabel).toBe('Less favourable nutritional profile');
    expect(res.gradeLabel.toLowerCase()).not.toContain('unsafe');
    expect(res.nova.group).toBe(4);
    expect(res.alerts.some((a) => a.title.toLowerCase().includes('palm'))).toBe(true);
    expect(res.alerts.some((a) => a.type === 'allergen_declared' && a.title.includes('Wheat'))).toBe(true);
    expect(res.scoreBreakdown.proteinIncluded).toBe(false);
  });

  it('withholds grade (INSUFFICIENT) when required nutrition values are missing instead of treating as zero', () => {
    const res = analyzeProductData(
      makeProduct({
        productName: 'Unreadable Biscuit Pack',
        nutritionPer100: {
          ...emptyNutrition,
          energyKcal: 480,
          proteinG: 7,
        },
      })
    );

    expect(res.overallGrade).toBe('INSUFFICIENT');
    expect(res.gradeLabel).toBe('Not Enough Information');
    expect(res.scoreBreakdown.missingRequiredForGrade.length).toBeGreaterThanOrEqual(2);
    expect(res.confidence.overallScore).toBeLessThan(65);
  });

  it('correctly normalizes per-serving values to per-100g when serving size is explicitly known', () => {
    const res = analyzeProductData(
      makeProduct({
        productName: 'Salted Butter',
        category: 'fats_oils_nuts',
        ingredientsRaw: 'Milk fat, Iodised salt',
        ingredientsList: ['Milk fat', 'Iodised salt'],
        nutritionBasis: 'per_serving',
        servingSizeText: '10 g',
        servingSizeValue: 10,
        servingSizeUnit: 'g',
        nutritionPer100: { ...emptyNutrition },
        nutritionPerServing: {
          energyKcal: 72.2,
          totalFatG: 8.0,
          saturatedFatG: 5.1,
          carbohydratesG: 0,
          totalSugarsG: 0,
          dietaryFibreG: 0,
          proteinG: 0.05,
          sodiumMg: 84,
          saltG: null,
        },
      })
    );

    expect(res.scoreBreakdown.normalizedFromServing).toBe(true);
    expect(res.nutritionPer100.totalFatG).toBeCloseTo(80, 0);
    expect(res.nutritionPer100.saturatedFatG).toBeCloseTo(51, 0);
    expect(res.nova.group).toBe(2); // Culinary fat + salt (salted butter) is NOVA 2 under FAO criteria
  });

  it('grades plain water as A and sweetened cola as D under beverage rules', () => {
    const water = analyzeProductData(
      makeProduct({
        productName: 'Packaged Drinking Water',
        category: 'beverages',
        isWater: true,
        nutritionBasis: 'per_100ml',
        ingredientsRaw: 'Purified water',
        ingredientsList: ['Purified water'],
        nutritionPer100: {
          energyKcal: 0,
          totalFatG: 0,
          saturatedFatG: 0,
          carbohydratesG: 0,
          totalSugarsG: 0,
          dietaryFibreG: 0,
          proteinG: 0,
          sodiumMg: 0,
          saltG: 0,
        },
      })
    );
    expect(water.overallGrade).toBe('A');

    const cola = analyzeProductData(
      makeProduct({
        productName: 'Sparkling Cola Drink',
        category: 'beverages',
        nutritionBasis: 'per_100ml',
        ingredientsRaw: 'Carbonated water, Sugar, Caramel Colour (INS 150d), Acidity Regulator (INS 338), Caffeine',
        ingredientsList: ['Carbonated water', 'Sugar', 'Caramel Colour (INS 150d)', 'Acidity Regulator (INS 338)', 'Caffeine'],
        nutritionPer100: {
          energyKcal: 44,
          totalFatG: 0,
          saturatedFatG: 0,
          carbohydratesG: 10.6,
          totalSugarsG: 10.6,
          dietaryFibreG: 0,
          proteinG: 0,
          sodiumMg: 10,
          saltG: null,
        },
      })
    );
    expect(cola.overallGrade).toBe('D');
    expect(cola.nova.group).toBe(4);
  });

  it('qualifies Multigrain claims when Refined Wheat Flour (Maida) is first ingredient', () => {
    const res = analyzeProductData(
      makeProduct({
        productName: 'Multigrain Digestive Biscuit',
        ingredientsRaw: 'Refined Wheat Flour (Maida), Whole Wheat Flour (Atta) 18%, Palm Oil, Sugar, Oats 4%',
        ingredientsList: [
          'Refined Wheat Flour (Maida)',
          'Whole Wheat Flour (Atta) 18%',
          'Palm Oil',
          'Sugar',
          'Oats 4%',
        ],
        nutritionPer100: {
          energyKcal: 470,
          totalFatG: 18,
          saturatedFatG: 8,
          carbohydratesG: 67,
          totalSugarsG: 19,
          dietaryFibreG: 4.5,
          proteinG: 7.5,
          sodiumMg: 360,
          saltG: null,
        },
        marketingClaims: ['Multigrain', 'No Added Sugar'],
      })
    );

    expect(res.claimsEvaluations.find((c) => c.claim === 'Multigrain')?.verdict).toBe('qualified');
    expect(res.claimsEvaluations.find((c) => c.claim === 'No Added Sugar')?.verdict).toBe('examine_closely');
  });

  it('flags OCR consistency errors when saturated fat exceeds total fat', () => {
    const res = analyzeProductData(
      makeProduct({
        nutritionPer100: {
          energyKcal: 400,
          totalFatG: 5,
          saturatedFatG: 12,
          carbohydratesG: 50,
          totalSugarsG: 10,
          dietaryFibreG: 3,
          proteinG: 5,
          sodiumMg: 200,
          saltG: null,
        },
      })
    );

    expect(res.consistencyChecks.some((c) => c.status === 'warning' && c.name.includes('Saturated Fat'))).toBe(true);
  });
});
