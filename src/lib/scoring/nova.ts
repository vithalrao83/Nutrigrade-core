import type { NovaResult } from './types';

/**
 * Rule-based NOVA processing classifier based on Monteiro et al. (2019) / FAO criteria.
 * NOTE: NOVA measures degree of industrial food processing — it is intentionally kept
 * SEPARATE from Nutrigrade's A–D nutritional profile grade.
 */

const NOVA_4_MARKERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(high[\s-]fructose corn syrup|hfcs|glucose[\s-]fructose syrup|invert sugar syrup|corn syrup)\b/i, label: 'Industrial sugar syrup' },
  { pattern: /\bmaltodextrin\b/i, label: 'Maltodextrin' },
  { pattern: /\bdextrose\b/i, label: 'Dextrose' },
  { pattern: /\b(hydrogenated|partially hydrogenated|interesterified)\b/i, label: 'Hydrogenated/interesterified fat' },
  { pattern: /\b(hydrolysed|hydrolyzed)\s+(vegetable|soy|soya|wheat|corn|plant)?\s*protein\b/i, label: 'Hydrolysed protein' },
  { pattern: /\b(soy protein isolate|whey protein isolate|milk protein isolate|gluten isolate|protein isolate)\b/i, label: 'Protein isolate' },
  { pattern: /\b(emulsifier|lecithin|ins\s*322|e\s*322|ins\s*471|e\s*471|ins\s*472|ins\s*476|polyglycerol|polysorbate|mono[\s-]?and[\s-]?diglycerides)\b/i, label: 'Emulsifier' },
  { pattern: /\b(flavour enhancer|flavor enhancer|monosodium glutamate|\bmsg\b|ins\s*621|e\s*621|ins\s*627|ins\s*631|ins\s*635|e\s*627|e\s*631|e\s*635|yeast extract)\b/i, label: 'Flavour enhancer' },
  { pattern: /\b(artificial flavour|artificial flavor|nature[\s-]identical flavour|nature[\s-]identical flavor|added flavour|added flavor|flavouring substances)\b/i, label: 'Industrial flavourings' },
  { pattern: /\b(ins\s*102|e\s*102|ins\s*110|e\s*110|ins\s*122|ins\s*124|ins\s*129|ins\s*133|ins\s*150[a-d]|e\s*150[a-d]|tartrazine|sunset yellow|allura red|synthetic food colour|artificial colou?r)\b/i, label: 'Industrial food colour' },
  { pattern: /\b(sucralose|aspartame|acesulfame|saccharin|neotame|steviol|ins\s*950|ins\s*951|ins\s*954|ins\s*955|e\s*950|e\s*951|e\s*955|non[\s-]nutritive sweetener|artificial sweetener)\b/i, label: 'Non-sugar sweetener' },
  { pattern: /\b(guar gum|xanthan gum|carrageenan|cmc|carboxymethyl cellulose|ins\s*407|ins\s*412|ins\s*415|ins\s*466|e\s*407|e\s*412|e\s*415|stabiliz?er|thickener|modified starch|modified corn starch|ins\s*14\d\d)\b/i, label: 'Thickener / stabilizer / modified starch' },
  { pattern: /\b(sodium benzoate|potassium sorbate|ins\s*211|e\s*211|ins\s*202|e\s*202|tbhq|ins\s*319|e\s*319|bha|bht|sodium nitrite|ins\s*250|sulphite|sulfite|ins\s*22\d)\b/i, label: 'Cosmetic/industrial preservative or antioxidant' },
  { pattern: /\b(anti[\s-]caking|ins\s*551|humectant|glazing agent|foaming agent|acidity regulator.*ins\s*33[89]|ins\s*338|phosphoric acid)\b/i, label: 'Industrial processing additive' },
  { pattern: /\b(raising agent|ins\s*500|ins\s*503|ins\s*450|liquid glucose)\b/i, label: 'Commercial formulation agent' },
];

const NOVA_3_MARKERS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\b(salt|iodised salt|iodized salt|sea salt)\b/i, label: 'Added salt' },
  { pattern: /\b(sugar|cane sugar|jaggery|gur|honey|molasses)\b/i, label: 'Added sugar' },
  { pattern: /\b(oil|palm oil|sunflower oil|mustard oil|groundnut oil|olive oil|coconut oil|vegetable oil|ghee|butter)\b/i, label: 'Culinary oil or fat' },
  { pattern: /\b(vinegar|brine|smoked|canned|salted|fermented)\b/i, label: 'Preservation ingredient/method' },
];

const NOVA_2_TERMS = /^(salt|iodised salt|iodized salt|sugar|cane sugar|jaggery|honey|ghee|butter|olive oil|sunflower oil|mustard oil|groundnut oil|coconut oil|refined palm oil|palm oil|vegetable oil|corn starch|tapioca starch)$/i;

export function classifyNova(
  ingredientsList: string[],
  ingredientsRaw: string | null,
  category?: string
): NovaResult {
  const text = (ingredientsRaw || ingredientsList.join(', ')).trim();
  const cleanItems = ingredientsList
    .map((item) => item.replace(/\([^)]*\)/g, '').trim())
    .filter(Boolean);

  if (!text || text.length < 2) {
    return {
      group: null,
      label: 'NOVA Unavailable',
      shortDescription: 'Ingredients list is missing or unreadable.',
      detailedDescription:
        'NOVA classification requires a readable ingredients list to detect industrial processing markers. Processing level is never guessed from product name alone.',
      markersFound: [],
      confidenceNote: 'Upload a clear photo of the ingredients panel to determine NOVA group.',
    };
  }

  // Check for NOVA 4 markers
  const found4: string[] = [];
  for (const marker of NOVA_4_MARKERS) {
    if (marker.pattern.test(text) && !found4.includes(marker.label)) {
      found4.push(marker.label);
    }
  }

  // Distinguish plain baking soda / pure single culinary ingredients
  const isVerySimpleList = cleanItems.length > 0 && cleanItems.length <= 2;

  if (found4.length > 0 && !(isVerySimpleList && found4.length === 1 && found4[0] === 'Commercial formulation agent')) {
    return {
      group: 4,
      label: 'NOVA 4 · Ultra-processed',
      shortDescription: 'Contains industrial formulation markers such as additives, flavourings, or extracted substances.',
      detailedDescription:
        'NOVA 4 foods are formulations made mostly or entirely from substances derived from foods plus cosmetic additives (such as emulsifiers, flavour enhancers, colours, stabilizers, or industrial sweeteners) not typically used in home kitchens. Note: Processing level is distinct from nutritional profile.',
      markersFound: found4.slice(0, 8),
      confidenceNote: 'Identified from ingredient text markers based on FAO/Monteiro NOVA criteria.',
    };
  }

  // Check for NOVA 2 (single culinary ingredient: oil, butter, sugar, salt)
  if (
    (cleanItems.length === 1 && NOVA_2_TERMS.test(cleanItems[0])) ||
    (category === 'fats_oils_nuts' && cleanItems.length <= 2 && cleanItems.every((i) => /oil|ghee|butter|fat|salt/i.test(i)))
  ) {
    return {
      group: 2,
      label: 'NOVA 2 · Processed culinary ingredient',
      shortDescription: 'Derived directly from whole foods for use in cooking and seasoning (e.g., oils, butter, sugar, salt).',
      detailedDescription:
        'NOVA 2 includes substances obtained from Group 1 foods or nature by pressing, refining, grinding, or drying — such as edible oils, ghee, butter, sugar, and iodised salt — normally used in culinary preparation.',
      markersFound: cleanItems.slice(0, 3),
      confidenceNote: 'Classified based on simple single/dual culinary ingredient list.',
    };
  }

  // Check for NOVA 3 (minimally processed base + added salt/sugar/oil)
  const found3: string[] = [];
  for (const marker of NOVA_3_MARKERS) {
    if (marker.pattern.test(text) && !found3.includes(marker.label)) {
      found3.push(marker.label);
    }
  }

  if (found3.length > 0 && cleanItems.length >= 2) {
    return {
      group: 3,
      label: 'NOVA 3 · Processed food',
      shortDescription: 'Simple foods combined with culinary ingredients such as salt, sugar, oil, or butter.',
      detailedDescription:
        'NOVA 3 foods are produced by combining Group 1 foods with Group 2 culinary ingredients (salt, sugar, oil, ghee, butter) — for example salted butter, canned vegetables in brine, plain roasted salted nuts, or simple artisanal bread.',
      markersFound: found3.slice(0, 5),
      confidenceNote: 'No classic NOVA 4 industrial markers detected in the provided ingredients list.',
    };
  }

  // Default: NOVA 1 (Unprocessed or minimally processed)
  return {
    group: 1,
    label: 'NOVA 1 · Unprocessed / minimally processed',
    shortDescription: 'Contains whole or minimally altered natural food ingredients with no added industrial markers.',
    detailedDescription:
      'NOVA 1 foods are edible parts of plants or animals altered only by basic physical processes like drying, milling, pasteurizing, freezing, or vacuum packaging — without added salt, sugar, oils, or cosmetic additives.',
    markersFound: [],
    confidenceNote: 'No added culinary or ultra-processing markers detected. Verify against the original label if unsure.',
  };
}
