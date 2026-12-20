import type { IngredientAlert } from './types';

interface AllergenRule {
  label: string;
  pattern: RegExp;
  regulation: string;
}

/**
 * Major allergens required under FSSAI Labelling & Display Regulations (India)
 * and Codex Alimentarius Commission standards.
 */
const MAJOR_ALLERGEN_RULES: AllergenRule[] = [
  {
    label: 'Milk / Dairy',
    pattern: /\b(milk|milk solids|milk powder|skimmed milk|whole milk|whey|casein|caseinate|lactose|butter|ghee|cheese|paneer|cream|buttermilk|yogurt|curd|milk fat)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Wheat / Gluten',
    pattern: /\b(wheat|atta|maida|suji|semolina|rava|dalia|gluten|barley|malt|rye|spelt|triticale|oats)\b/i,
    regulation: 'FSSAI / Codex cereals containing gluten',
  },
  {
    label: 'Soy / Soya',
    pattern: /\b(soy|soya|soybean|soy lecithin|soya lecithin|tofu|soy protein|soya flour)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Peanuts (Groundnuts)',
    pattern: /\b(peanut|peanuts|groundnut|groundnuts|arachis)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Tree Nuts',
    pattern: /\b(almond|almonds|cashew|cashews|walnut|walnuts|pistachio|hazelnut|pecan|macadamia|brazil nut|pine nut|tree nut)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Egg',
    pattern: /\b(egg|eggs|albumen|egg powder|egg yolk|ovalbumin)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Fish',
    pattern: /\b(fish|anchovy|tuna|salmon|sardine|mackerel|fish oil|cod liver)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Crustaceans / Shellfish',
    pattern: /\b(prawn|shrimp|crab|lobster|crustacean|shellfish|mollusc)\b/i,
    regulation: 'FSSAI / Codex major allergen',
  },
  {
    label: 'Sesame',
    pattern: /\b(sesame|til|tahini|gingelly)\b/i,
    regulation: 'Codex / global allergen advisory',
  },
  {
    label: 'Sulphites',
    pattern: /\b(sulphite|sulfite|metabisulphite|metabisulfite|ins\s*22[0-8]|e\s*22[0-8])\b/i,
    regulation: 'FSSAI / Codex (≥10 mg/kg declaration)',
  },
  {
    label: 'Mustard',
    pattern: /\b(mustard|sarson|rai)\b/i,
    regulation: 'Global allergen advisory (EU/Canada)',
  },
];

interface ObservationRule {
  id: string;
  title: string;
  pattern: RegExp;
  severity: 'moderate' | 'info';
  detail: string;
  sourceRef: string;
}

const INGREDIENT_OBSERVATIONS: ObservationRule[] = [
  {
    id: 'obs-palm-oil',
    title: 'Contains palm / palm kernel oil',
    pattern: /\b(palm oil|palmolein|palm olein|palm kernel oil|rbd palm)\b/i,
    severity: 'moderate',
    detail:
      'Palm oil and palm kernel oil are higher in saturated fat than many liquid vegetable oils (like mustard, sunflower, or olive oil). Check the saturated fat row for the exact amount.',
    sourceRef: 'WHO Saturated Fat Guidance',
  },
  {
    id: 'obs-hydrogenated-trans',
    title: 'Contains hydrogenated / interesterified fats',
    pattern: /\b(partially hydrogenated|hydrogenated vegetable oil|vanaspati|trans fat)\b/i,
    severity: 'moderate',
    detail:
      'Hydrogenated fats can be a source of industrial trans fats or concentrated saturated fat. WHO recommends keeping trans fat below 1% of total daily energy intake.',
    sourceRef: 'WHO / FSSAI Trans Fat Limit (≤2% of oils/fats)',
  },
  {
    id: 'obs-added-sugar-early',
    title: 'Added sugars or syrups present',
    pattern: /\b(refined sugar|cane sugar|sucrose|sugar|high[\s-]fructose corn syrup|hfcs|invert sugar|liquid glucose|glucose syrup|dextrose|maltodextrin)\b/i,
    severity: 'info',
    detail:
      'Contains one or more free/added sugar or rapidly digestible syrup ingredients. Review the total and added sugar values per 100 g/ml and per serving.',
    sourceRef: 'WHO Free Sugars Guideline',
  },
  {
    id: 'obs-non-sugar-sweetener',
    title: 'Contains non-sugar sweetener',
    pattern: /\b(sucralose|aspartame|acesulfame|saccharin|neotame|steviol|ins\s*950|ins\s*951|ins\s*954|ins\s*955)\b/i,
    severity: 'info',
    detail:
      'Non-sugar sweeteners reduce sugar calories but WHO notes they are not recommended as a primary long-term strategy for weight control. Check for PKU warnings if aspartame is listed.',
    sourceRef: 'WHO 2023 Non-Sugar Sweeteners Guideline / FSSAI',
  },
  {
    id: 'obs-synthetic-colour',
    title: 'Contains synthetic food colour',
    pattern: /\b(tartrazine|ins\s*102|e\s*102|sunset yellow|ins\s*110|e\s*110|carmoisine|ins\s*122|ponceau|ins\s*124|allura red|ins\s*129|brilliant blue|ins\s*133|ins\s*150d|e\s*150d)\b/i,
    severity: 'info',
    detail:
      'Permitted within regulatory maximum limits under FSSAI/Codex standards. Some synthetic azo colours (e.g., INS 102, 110, 122, 124, 129) carry advisory notices in regions such as the EU.',
    sourceRef: 'FSSAI Additive Standards / EFSA',
  },
  {
    id: 'obs-msg-enhancer',
    title: 'Contains savoury flavour enhancers (INS 621 / 627 / 631 / 635)',
    pattern: /\b(monosodium glutamate|\bmsg\b|ins\s*621|e\s*621|ins\s*627|ins\s*631|ins\s*635|e\s*627|e\s*631|e\s*635)\b/i,
    severity: 'info',
    detail:
      'Approved by FSSAI, JECFA, and FDA to boost umami/savoury flavour. Often paired with higher-sodium seasonings; check the sodium/salt scale.',
    sourceRef: 'JECFA / FSSAI',
  },
  {
    id: 'obs-caffeine',
    title: 'Contains caffeine',
    pattern: /\b(caffeine|guarana|coffee extract)\b/i,
    severity: 'info',
    detail:
      'Caffeinated products are regulated with advisory notices for children and pregnant/lactating individuals in India (FSSAI).',
    sourceRef: 'FSSAI Caffeinated Beverage Regulations',
  },
  {
    id: 'obs-tbhq-preservative',
    title: 'Contains TBHQ / synthetic antioxidant',
    pattern: /\b(tbhq|ins\s*319|e\s*319|ins\s*320|bha|ins\s*321|bht)\b/i,
    severity: 'info',
    detail:
      'Used in tiny regulated amounts to prevent oils from going rancid during storage. Permitted within strict maximum residue limits by FSSAI and Codex.',
    sourceRef: 'JECFA / FSSAI',
  },
];

export function detectAlerts(
  ingredientsRaw: string | null,
  ingredientsList: string[],
  declaredFromLabel: string[],
  mayContainFromLabel: string[],
  firstThreeIngredients?: string[]
): IngredientAlert[] {
  const alerts: IngredientAlert[] = [];
  const seenKeys = new Set<string>();
  const fullText = (ingredientsRaw || ingredientsList.join(', ')).trim();

  // 1. Explicitly declared allergens on the label (highest priority & clearly labelled)
  for (const allergen of declaredFromLabel) {
    const clean = allergen.trim();
    if (!clean) continue;
    const key = `declared-${clean.toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    alerts.push({
      id: key,
      type: 'allergen_declared',
      severity: 'high',
      title: `Declared Allergen: ${clean}`,
      detail: 'Explicitly listed in the allergen declaration on the product label.',
      matchedTerm: clean,
      sourceRef: 'Printed on label',
    });
  }

  // 2. Also detect major allergens appearing directly in the ingredients list (if not already declared)
  if (fullText) {
    for (const rule of MAJOR_ALLERGEN_RULES) {
      const match = fullText.match(rule.pattern);
      if (!match) continue;
      const alreadyDeclared = alerts.some(
        (a) =>
          a.type === 'allergen_declared' &&
          (a.matchedTerm.toLowerCase().includes(rule.label.split(' ')[0].toLowerCase()) ||
            rule.pattern.test(a.matchedTerm))
      );
      if (alreadyDeclared) continue;
      const key = `inferred-allergen-${rule.label.toLowerCase()}`;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      alerts.push({
        id: key,
        type: 'allergen_declared',
        severity: 'high',
        title: `Possible Allergen in Ingredients: ${rule.label}`,
        detail: `Matched "${match[0]}" in the ingredient list. Always verify the physical packaging allergen box before consuming.`,
        matchedTerm: match[0],
        sourceRef: rule.regulation,
      });
    }
  }

  // 3. "May contain" cross-contact advisories
  for (const may of mayContainFromLabel) {
    const clean = may.trim();
    if (!clean) continue;
    const key = `may-${clean.toLowerCase()}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    alerts.push({
      id: key,
      type: 'allergen_may_contain',
      severity: 'moderate',
      title: `May Contain: ${clean}`,
      detail: 'Cross-contact advisory declared by the manufacturer (shared equipment or facility).',
      matchedTerm: clean,
      sourceRef: 'Printed advisory on label',
    });
  }

  // 4. General ingredient observations (clearly separated from allergens!)
  if (fullText) {
    for (const obs of INGREDIENT_OBSERVATIONS) {
      const match = fullText.match(obs.pattern);
      if (!match) continue;
      let detail = obs.detail;
      // Extra helpful context if added sugar is in the top 3 ingredients
      if (
        obs.id === 'obs-added-sugar-early' &&
        firstThreeIngredients?.some((item) => obs.pattern.test(item))
      ) {
        detail = `Listed among the first three ingredients (meaning it makes up a substantial proportion by weight). ${obs.detail}`;
      }
      alerts.push({
        id: obs.id,
        type: 'ingredient_observation',
        severity: obs.severity,
        title: obs.title,
        detail,
        matchedTerm: match[0],
        sourceRef: obs.sourceRef,
      });
    }
  }

  // 5. Special FSSAI regulatory note for phenylalanine (PKU) when aspartame is present
  if (/\baspartame\b|\bins\s*951\b|\be\s*951\b/i.test(fullText)) {
    alerts.push({
      id: 'reg-pku',
      type: 'regulatory_note',
      severity: 'moderate',
      title: 'Phenylketonuria (PKU) Note',
      detail: 'Aspartame is a source of phenylalanine. Products containing aspartame must display a warning for individuals with PKU.',
      matchedTerm: 'Aspartame',
      sourceRef: 'FSSAI Labelling Regulations',
    });
  }

  return alerts;
}
