import type { DecodedIngredient } from './types';

export interface GlossaryEntry {
  canonicalName: string;
  aliases: string[];
  insCodes: string[];
  category: string;
  summary: string;
  purpose: string;
  nutritionNotes: string | null;
  considerations: string | null;
  novaMarker: 1 | 2 | 3 | 4 | null;
  sourceRef: string | null;
}

/**
 * Core built-in glossary synchronized with `public.ingredient_glossary` in Supabase.
 * Works offline and synchronously inside the deterministic engine.
 */
export const LOCAL_INGREDIENT_GLOSSARY: GlossaryEntry[] = [
  {
    canonicalName: 'Refined Wheat Flour (Maida)',
    aliases: ['maida', 'refined wheat flour', 'enriched wheat flour'],
    insCodes: [],
    category: 'Flour / Grain',
    summary: 'Finely milled wheat flour with bran and germ removed.',
    purpose: 'Provides soft, light texture and elasticity in biscuits, breads, noodles, and baked goods.',
    nutritionNotes: 'Primarily refined starch with lower dietary fibre than whole wheat flour (atta).',
    considerations: 'Frequent intake as a staple without fibre may cause faster blood glucose spikes.',
    novaMarker: 2,
    sourceRef: 'ICMR-NIN Dietary Guidelines 2024',
  },
  {
    canonicalName: 'Whole Wheat Flour (Atta)',
    aliases: ['atta', 'whole wheat flour', 'wholemeal flour', 'whole grain wheat'],
    insCodes: [],
    category: 'Flour / Grain',
    summary: 'Flour milled from the entire wheat kernel including bran, germ, and endosperm.',
    purpose: 'Adds structure, nutty flavour, and natural dietary fibre.',
    nutritionNotes: 'Retains more fibre, B vitamins, and minerals compared with refined wheat flour.',
    considerations: 'Contains gluten; unsuitable for people with coeliac disease or wheat allergy.',
    novaMarker: 1,
    sourceRef: 'FSSAI / ICMR-NIN',
  },
  {
    canonicalName: 'Palm Oil',
    aliases: ['palm oil', 'palmolein', 'palm olein', 'refined palm oil', 'rbd palm oil', 'edible vegetable oil (palm)'],
    insCodes: [],
    category: 'Fat / Oil',
    summary: 'Edible vegetable oil derived from the fruit pulp of the oil palm.',
    purpose: 'Provides crispness, frying stability, and extended shelf life at low cost.',
    nutritionNotes: 'Roughly 45–50% saturated fat.',
    considerations: 'Check the Nutrition Facts saturated fat value; moderate intake of saturated-fat-rich snacks is recommended.',
    novaMarker: 2,
    sourceRef: 'WHO Saturated Fat Guidelines',
  },
  {
    canonicalName: 'Palm Kernel Oil',
    aliases: ['palm kernel oil', 'fractionated palm kernel oil'],
    insCodes: [],
    category: 'Fat / Oil',
    summary: 'Edible oil pressed from the seed (kernel) of the oil palm.',
    purpose: 'Creates a firm, smooth melting texture in compound chocolates and cream fillings.',
    nutritionNotes: 'Very high in saturated fat (often over 80%).',
    considerations: 'Distinct from palm oil with higher saturated fat density; portion moderation recommended.',
    novaMarker: 2,
    sourceRef: 'WHO / ICMR-NIN',
  },
  {
    canonicalName: 'Sugar',
    aliases: ['sugar', 'sucrose', 'refined sugar', 'cane sugar', 'white sugar', 'icing sugar', 'invert sugar'],
    insCodes: [],
    category: 'Sweetener',
    summary: 'Simple carbohydrate (sucrose) typically extracted from sugarcane or sugar beet.',
    purpose: 'Adds sweetness, browning, moisture retention, and structure.',
    nutritionNotes: 'Provides ~4 kcal/g with negligible vitamins, minerals, or fibre.',
    considerations: 'WHO advises limiting free sugars to under 10% of daily energy (ideally under 5%).',
    novaMarker: 2,
    sourceRef: 'WHO Free Sugars Guideline',
  },
  {
    canonicalName: 'Maltodextrin',
    aliases: ['maltodextrin'],
    insCodes: [],
    category: 'Carbohydrate / Bulking Agent',
    summary: 'Rapidly digestible starch-derived polysaccharide from corn, rice, or potato.',
    purpose: 'Used as a bulking agent, thickener, or carrier for flavourings and seasonings.',
    nutritionNotes: 'High glycaemic index carbohydrate (~4 kcal/g).',
    considerations: 'Common marker in formulated seasoning mixes, drinks, and snack coatings.',
    novaMarker: 4,
    sourceRef: 'NOVA / Codex Alimentarius',
  },
  {
    canonicalName: 'Soy Lecithin',
    aliases: ['soy lecithin', 'soya lecithin', 'lecithin'],
    insCodes: ['INS 322', 'E322'],
    category: 'Emulsifier',
    summary: 'Phospholipid mixture commonly derived from soybeans or sunflower seeds.',
    purpose: 'Keeps oils and water-based ingredients smoothly blended (e.g., chocolate, biscuits).',
    nutritionNotes: 'Used in very small functional amounts (<1%).',
    considerations: 'Soy-derived lecithin can be relevant for soy allergy declarations.',
    novaMarker: 4,
    sourceRef: 'FSSAI / Codex',
  },
  {
    canonicalName: 'Monosodium Glutamate (MSG)',
    aliases: ['msg', 'monosodium glutamate'],
    insCodes: ['INS 621', 'E621'],
    category: 'Flavour Enhancer',
    summary: 'Sodium salt of glutamic acid, an amino acid found naturally in tomatoes and cheese.',
    purpose: 'Boosts savoury (umami) flavour in noodles, soups, and seasonings.',
    nutritionNotes: 'Contains roughly one-third the sodium of table salt by weight.',
    considerations: 'Approved within standards by FSSAI, JECFA, and FDA. Some individuals report mild temporary sensitivity at high intakes.',
    novaMarker: 4,
    sourceRef: 'JECFA / FSSAI',
  },
  {
    canonicalName: 'Nucleotide Flavour Enhancers',
    aliases: ['disodium guanylate', 'disodium inosinate', 'disodium 5-ribonucleotides'],
    insCodes: ['INS 627', 'INS 631', 'INS 635', 'E627', 'E631', 'E635'],
    category: 'Flavour Enhancer',
    summary: 'Purine-based savoury taste enhancers frequently used alongside MSG.',
    purpose: 'Intensifies umami taste in crisps, instant noodles, and soup powders.',
    nutritionNotes: 'Trace quantities; negligible caloric impact.',
    considerations: 'Classic indicator of ultra-processed savoury formulations.',
    novaMarker: 4,
    sourceRef: 'Codex GSFA / FSSAI',
  },
  {
    canonicalName: 'Sodium Benzoate',
    aliases: ['sodium benzoate'],
    insCodes: ['INS 211', 'E211'],
    category: 'Preservative',
    summary: 'Sodium salt of benzoic acid that slows yeast, mould, and bacterial growth.',
    purpose: 'Extends shelf life of acidic beverages, sauces, jams, and pickles.',
    nutritionNotes: 'No significant macronutrient contribution.',
    considerations: 'Regulated with maximum permitted limits by FSSAI and Codex.',
    novaMarker: 4,
    sourceRef: 'FSSAI / JECFA',
  },
  {
    canonicalName: 'Potassium Sorbate',
    aliases: ['potassium sorbate'],
    insCodes: ['INS 202', 'E202'],
    category: 'Preservative',
    summary: 'Potassium salt of sorbic acid widely used to prevent mould and yeast spoilage.',
    purpose: 'Preserves cheese, baked goods, dips, and beverages.',
    nutritionNotes: 'Trace amounts; minimal nutritional effect.',
    considerations: 'Permitted within FSSAI/Codex maximum levels.',
    novaMarker: 4,
    sourceRef: 'Codex / FSSAI',
  },
  {
    canonicalName: 'Citric Acid',
    aliases: ['citric acid'],
    insCodes: ['INS 330', 'E330'],
    category: 'Acidity Regulator',
    summary: 'Organic acid naturally found in lemons and limes; produced commercially via fermentation.',
    purpose: 'Balances sourness, controls pH, and helps maintain colour and freshness.',
    nutritionNotes: 'Negligible calories at food usage levels.',
    considerations: 'Frequent exposure to acidic beverages can contribute to dental enamel wear.',
    novaMarker: 3,
    sourceRef: 'Codex / FSSAI',
  },
  {
    canonicalName: 'Sodium Bicarbonate',
    aliases: ['baking soda', 'sodium bicarbonate'],
    insCodes: ['INS 500', 'INS 500(ii)', 'E500'],
    category: 'Raising Agent',
    summary: 'Common alkaline leavening compound used in home and industrial baking.',
    purpose: 'Releases CO₂ when heated or paired with acid to make dough rise.',
    nutritionNotes: 'Contributes modest sodium.',
    considerations: 'Routine culinary leavening agent; check total sodium on panel.',
    novaMarker: 2,
    sourceRef: 'Codex / FSSAI',
  },
  {
    canonicalName: 'Iodised Salt',
    aliases: ['salt', 'iodised salt', 'iodized salt', 'table salt', 'sodium chloride', 'sea salt'],
    insCodes: [],
    category: 'Salt / Mineral',
    summary: 'Sodium chloride fortified with small amounts of iodine.',
    purpose: 'Enhances flavour, helps preserve food, and supports dough structure.',
    nutritionNotes: '1 g salt provides roughly 390–400 mg sodium.',
    considerations: 'WHO recommends less than 5 g salt (2,000 mg sodium) per day for adults.',
    novaMarker: 2,
    sourceRef: 'WHO / FSSAI',
  },
  {
    canonicalName: 'Milk Solids',
    aliases: ['milk solids', 'milk powder', 'skimmed milk powder', 'whole milk powder', 'whey powder', 'milk fat'],
    insCodes: [],
    category: 'Dairy',
    summary: 'Concentrated milk solids containing proteins, lactose, minerals, and varying milk fat.',
    purpose: 'Adds creaminess, protein, dairy aroma, and body.',
    nutritionNotes: 'Provides protein and calcium along with lactose (natural milk sugar).',
    considerations: 'Declared allergen: Milk/Dairy.',
    novaMarker: 1,
    sourceRef: 'FSSAI / Codex',
  },
  {
    canonicalName: 'Guar Gum',
    aliases: ['guar gum'],
    insCodes: ['INS 412', 'E412'],
    category: 'Stabilizer / Thickener',
    summary: 'Soluble fibre extracted from guar beans.',
    purpose: 'Thickens and prevents separation in sauces, ice creams, and dairy beverages.',
    nutritionNotes: 'Small functional amounts; behaves as a soluble fibre.',
    considerations: 'Generally well tolerated at food levels.',
    novaMarker: 4,
    sourceRef: 'FSSAI / JECFA',
  },
  {
    canonicalName: 'Xanthan Gum',
    aliases: ['xanthan gum'],
    insCodes: ['INS 415', 'E415'],
    category: 'Stabilizer / Thickener',
    summary: 'Fermentation-derived polysaccharide used to thicken liquids.',
    purpose: 'Stabilizes dressings, sauces, and gluten-free batters.',
    nutritionNotes: 'Non-digestible carbohydrate used in tiny quantities.',
    considerations: 'Well tolerated at standard concentrations.',
    novaMarker: 4,
    sourceRef: 'Codex / FSSAI',
  },
  {
    canonicalName: 'Caramel Colour (INS 150d)',
    aliases: ['caramel colour', 'caramel color', 'sulfite ammonia caramel'],
    insCodes: ['INS 150d', 'E150d'],
    category: 'Food Colour',
    summary: 'Dark brown water-soluble food colouring made by heat-treating sugars with sulfite and ammonium compounds.',
    purpose: 'Creates consistent brown colour in colas, sauces, and gravies.',
    nutritionNotes: 'Adds no meaningful nutrients.',
    considerations: 'Permitted within regulatory maximums; common marker of ultra-processed beverages.',
    novaMarker: 4,
    sourceRef: 'JECFA / FSSAI',
  },
  {
    canonicalName: 'TBHQ',
    aliases: ['tbhq', 'tertiary butylhydroquinone'],
    insCodes: ['INS 319', 'E319'],
    category: 'Antioxidant',
    summary: 'Synthetic antioxidant added in tiny quantities to fats and oils.',
    purpose: 'Delays rancidity and extends shelf life of fried snacks and oils.',
    nutritionNotes: 'No nutritional contribution.',
    considerations: 'Strictly regulated with maximum permitted levels by FSSAI and Codex.',
    novaMarker: 4,
    sourceRef: 'JECFA / FSSAI',
  },
  {
    canonicalName: 'Sucralose',
    aliases: ['sucralose'],
    insCodes: ['INS 955', 'E955'],
    category: 'Non-sugar Sweetener',
    summary: 'High-intensity zero-calorie sweetener derived from sucrose.',
    purpose: 'Provides sweetness with far fewer calories or sugars.',
    nutritionNotes: 'Zero calories; minimal direct glucose impact.',
    considerations: 'WHO notes non-sugar sweeteners are not recommended as a primary long-term weight-control tool.',
    novaMarker: 4,
    sourceRef: 'WHO 2023 / JECFA',
  },
  {
    canonicalName: 'Aspartame',
    aliases: ['aspartame'],
    insCodes: ['INS 951', 'E951'],
    category: 'Non-sugar Sweetener',
    summary: 'Low-calorie sweetener composed of aspartic acid and phenylalanine.',
    purpose: 'Sweetens low-sugar drinks and sugar-free products.',
    nutritionNotes: 'Negligible calories at typical usage levels.',
    considerations: 'Requires a phenylalanine warning for individuals with PKU. JECFA ADI: 40 mg/kg/day.',
    novaMarker: 4,
    sourceRef: 'JECFA / FSSAI',
  },
  {
    canonicalName: 'Tartrazine (INS 102)',
    aliases: ['tartrazine', 'yellow 5'],
    insCodes: ['INS 102', 'E102'],
    category: 'Food Colour',
    summary: 'Synthetic lemon-yellow azo food dye.',
    purpose: 'Provides bright yellow visual appeal in snacks, sweets, and beverages.',
    nutritionNotes: 'Zero nutritional contribution.',
    considerations: 'Permitted under FSSAI limits; carries an activity advisory notice in the EU.',
    novaMarker: 4,
    sourceRef: 'FSSAI / EFSA',
  },
  {
    canonicalName: 'Water',
    aliases: ['water', 'purified water', 'carbonated water', 'aqua'],
    insCodes: [],
    category: 'Base Ingredient',
    summary: 'Essential hydrating solvent and base ingredient.',
    purpose: 'Provides liquid volume, dissolves soluble ingredients, and supports texture.',
    nutritionNotes: 'Zero calories, sugars, or fats.',
    considerations: 'None.',
    novaMarker: 1,
    sourceRef: 'Standard food composition',
  },
];

function extractInsCode(raw: string): string | null {
  const m = raw.match(/\b(INS|E)\s*-?\s*(\d{3,4}[a-z]?(?:\([ivx]+\))?)\b/i);
  if (!m) return null;
  return `${m[1].toUpperCase()} ${m[2].toLowerCase()}`;
}

export function splitIngredientsList(raw: string | null): string[] {
  if (!raw || !raw.trim()) return [];
  // Split on commas outside parentheses so sub-ingredient lists stay grouped properly
  const cleaned = raw
    .replace(/^ingredients\s*[:\-]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const items: string[] = [];
  let buf = '';
  let depth = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';') && depth === 0) {
      const part = buf.trim().replace(/\.$/, '');
      if (part) items.push(part);
      buf = '';
    } else {
      buf += ch;
    }
  }
  const last = buf.trim().replace(/\.$/, '');
  if (last) items.push(last);
  return items.slice(0, 60);
}

export function decodeIngredients(
  ingredientsList: string[],
  extraGlossary: GlossaryEntry[] = []
): DecodedIngredient[] {
  const glossary = [...extraGlossary, ...LOCAL_INGREDIENT_GLOSSARY];
  return ingredientsList.map((raw) => {
    const lower = raw.toLowerCase();
    const insCode = extractInsCode(raw);

    const match = glossary.find((entry) => {
      if (insCode && entry.insCodes.some((code) => code.toLowerCase().replace(/\s+/g, '') === insCode.toLowerCase().replace(/\s+/g, ''))) {
        return true;
      }
      if (lower.includes(entry.canonicalName.toLowerCase())) return true;
      return entry.aliases.some((alias) => {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escaped}\\b`, 'i').test(lower);
      });
    });

    if (match) {
      return {
        rawName: raw,
        canonicalName: match.canonicalName,
        matchedFromGlossary: true,
        insCode: insCode || match.insCodes[0] || null,
        category: match.category,
        summary: match.summary,
        purpose: match.purpose,
        nutritionNotes: match.nutritionNotes,
        considerations: match.considerations,
        novaMarker: match.novaMarker,
        sourceRef: match.sourceRef,
      };
    }

    // Honest fallback — never invent scientific claims about unrecognized ingredients
    return {
      rawName: raw,
      canonicalName: raw.replace(/\s*\([^)]*\)\s*/g, '').trim() || raw,
      matchedFromGlossary: false,
      insCode,
      category: insCode ? 'Food Additive (Code)' : 'Listed Ingredient',
      summary: insCode
        ? `Listed with regulatory additive code ${insCode}. Specific role depends on the food class prefix on the label.`
        : 'Listed on the product label; no verified glossary entry matched automatically.',
      purpose: 'Check the label grouping (for example, "Emulsifier", "Flavouring", or "Spices") for its declared function.',
      nutritionNotes: null,
      considerations:
        'Nutrigrade does not invent explanations for unrecognized ingredients. Verify specific additive codes on the FSSAI or Codex GSFA reference.',
      novaMarker: insCode ? 4 : null,
      sourceRef: null,
    };
  });
}
