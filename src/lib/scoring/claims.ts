import type { ClaimEvaluation, FoodCategory, NutritionValues } from './types';

/**
 * Evaluates common front-of-pack marketing claims against extracted label facts.
 * IMPORTANT: Never accuses manufacturers of false advertising. Uses balanced,
 * evidence-grounded verdicts:
 * - supported: Available label facts align with common reference criteria.
 * - qualified: Partially aligns, or meets the claim while carrying another trade-off.
 * - examine_closely: Available label facts raise questions worth reviewing directly.
 * - insufficient_data: Not enough label information to evaluate reliably.
 */
export function evaluateMarketingClaims(
  claims: string[],
  nutritionPer100: NutritionValues,
  ingredientsRaw: string | null,
  ingredientsList: string[],
  category: FoodCategory
): ClaimEvaluation[] {
  if (!claims || claims.length === 0) return [];

  const isBev = category === 'beverages';
  const ingText = (ingredientsRaw || ingredientsList.join(', ')).toLowerCase();
  const topTwo = ingredientsList.slice(0, 2).join(' ').toLowerCase();
  const seen = new Set<string>();
  const results: ClaimEvaluation[] = [];

  for (const rawClaim of claims) {
    const claim = rawClaim.trim();
    if (!claim) continue;
    const norm = claim.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);

    // 1. No Added Sugar / Zero Added Sugar / Unsweetened
    if (/no\s+added\s+sugar|zero\s+added\s+sugar|without\s+added\s+sugar|unsweetened/i.test(norm)) {
      const addedSugars = nutritionPer100.addedSugarsG;
      const totalSugars = nutritionPer100.totalSugarsG;
      const hasAddedSugarIng = /\b(refined sugar|cane sugar|sucrose|sugar|jaggery|gur|honey|high[\s-]fructose|glucose syrup|liquid glucose|invert sugar|date syrup|maple syrup|maltodextrin)\b/i.test(ingText);
      const hasSweetener = /\b(sucralose|aspartame|acesulfame|steviol|stevia|erythritol|maltitol|sorbitol|ins\s*95[0-9]|ins\s*96[0-9])\b/i.test(ingText);

      if (!ingText && addedSugars === null && totalSugars === null) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Need the ingredients list and sugar values to review this claim.',
          evidence: 'Neither ingredients nor sugar values were available.',
        });
      } else if (addedSugars !== null && addedSugars !== undefined && addedSugars > 0.5) {
        results.push({
          claim,
          verdict: 'examine_closely',
          verdictLabel: 'Worth Checking',
          summary: `Label lists ${addedSugars} g added sugar per 100 ${isBev ? 'ml' : 'g'}, which warrants checking how the claim is defined on pack.`,
          evidence: `Nutrition panel reports ${addedSugars} g added sugar per 100 ${isBev ? 'ml' : 'g'}.`,
        });
      } else if (hasAddedSugarIng) {
        results.push({
          claim,
          verdict: 'examine_closely',
          verdictLabel: 'Worth Checking',
          summary: 'The ingredients list mentions sugar, syrup, or concentrated sweeteners (such as jaggery/honey/maltodextrin).',
          evidence: `Check ingredient list wording carefully.${totalSugars !== null ? ` Total sugars: ${totalSugars} g per 100 ${isBev ? 'ml' : 'g'}.` : ''}`,
        });
      } else if (hasSweetener) {
        results.push({
          claim,
          verdict: 'qualified',
          verdictLabel: 'Qualified',
          summary: 'No added sucrose detected, but the product uses non-sugar sweeteners or sugar alcohols.',
          evidence: `Sweetener detected in ingredients list.${totalSugars !== null ? ` Total sugars: ${totalSugars} g per 100 ${isBev ? 'ml' : 'g'}.` : ''}`,
        });
      } else if (totalSugars !== null && totalSugars > (isBev ? 8 : 15)) {
        results.push({
          claim,
          verdict: 'qualified',
          verdictLabel: 'Qualified',
          summary: `No added sugar ingredients detected, though natural total sugars are notable (${totalSugars} g per 100 ${isBev ? 'ml' : 'g'}).`,
          evidence: 'Fruits, concentrates, or dairy naturally contain sugars that still contribute energy.',
        });
      } else {
        results.push({
          claim,
          verdict: 'supported',
          verdictLabel: 'Supported by Label',
          summary: 'No added sugar ingredients detected in the available list.',
          evidence: totalSugars !== null ? `Total sugars: ${totalSugars} g per 100 ${isBev ? 'ml' : 'g'}.` : 'Verify the physical ingredients panel for completeness.',
        });
      }
      continue;
    }

    // 2. High Protein / Protein Rich / Source of Protein
    if (/high\s+protein|rich\s+in\s+protein|protein[\s-]rich|source\s+of\s+protein|extra\s+protein/i.test(norm)) {
      const protein = nutritionPer100.proteinG;
      const kcal = nutritionPer100.energyKcal;
      const isHighClaim = /high|rich|extra/i.test(norm);
      const minThreshold = isBev ? (isHighClaim ? 5 : 2.5) : isHighClaim ? 10 : 5;

      if (protein === null) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Protein value was not available to evaluate this claim.',
          evidence: 'Missing protein per 100 g/ml value.',
        });
      } else {
        const energyPct = kcal && kcal > 0 ? Math.round(((protein * 4) / kcal) * 100) : null;
        const energyTarget = isHighClaim ? 20 : 10; // FSSAI/Codex % energy reference
        if (protein >= minThreshold || (energyPct !== null && energyPct >= energyTarget)) {
          const highSugarTradeoff = (nutritionPer100.totalSugarsG ?? 0) > (isBev ? 8 : 15);
          results.push({
            claim,
            verdict: highSugarTradeoff ? 'qualified' : 'supported',
            verdictLabel: highSugarTradeoff ? 'Qualified' : 'Supported by Label',
            summary: highSugarTradeoff
              ? `Provides ${protein} g protein per 100 ${isBev ? 'ml' : 'g'}, though total sugars are also relatively high (${nutritionPer100.totalSugarsG} g).`
              : `Provides ${protein} g protein per 100 ${isBev ? 'ml' : 'g'}${energyPct !== null ? ` (~${energyPct}% of energy from protein)` : ''}, consistent with common protein claim thresholds.`,
            evidence: `Protein: ${protein} g / 100 ${isBev ? 'ml' : 'g'}${kcal ? ` · Energy: ${kcal} kcal` : ''}.`,
          });
        } else {
          results.push({
            claim,
            verdict: 'examine_closely',
            verdictLabel: 'Worth Checking',
            summary: `Protein is ${protein} g per 100 ${isBev ? 'ml' : 'g'}${energyPct !== null ? ` (~${energyPct}% of energy)` : ''}, below typical "${isHighClaim ? 'high protein' : 'source of protein'}" benchmarks.`,
            evidence: `Typical reference: ~${minThreshold} g per 100 ${isBev ? 'ml' : 'g'} or ≥${energyTarget}% of energy (FSSAI/Codex context).`,
          });
        }
      }
      continue;
    }

    // 3. Rich in Fibre / High Fibre / Source of Fibre
    if (/high\s+fib(re|er)|rich\s+in\s+fib(re|er)|fib(re|er)[\s-]rich|source\s+of\s+fib(re|er)/i.test(norm)) {
      const fibre = nutritionPer100.dietaryFibreG;
      const isHighClaim = /high|rich/i.test(norm);
      const target = isBev ? (isHighClaim ? 3 : 1.5) : isHighClaim ? 6 : 3;

      if (fibre === null) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Dietary fibre value is missing from the extracted nutrition label.',
          evidence: 'Cannot evaluate fibre claims without the declared fibre figure.',
        });
      } else if (fibre >= target) {
        results.push({
          claim,
          verdict: 'supported',
          verdictLabel: 'Supported by Label',
          summary: `Contains ${fibre} g dietary fibre per 100 ${isBev ? 'ml' : 'g'}, meeting the ≥${target} g benchmark.`,
          evidence: `Dietary fibre: ${fibre} g / 100 ${isBev ? 'ml' : 'g'} (Codex/FSSAI context).`,
        });
      } else {
        results.push({
          claim,
          verdict: 'examine_closely',
          verdictLabel: 'Worth Checking',
          summary: `Contains ${fibre} g dietary fibre per 100 ${isBev ? 'ml' : 'g'}, below the typical ≥${target} g/100 ${isBev ? 'ml' : 'g'} reference for "${isHighClaim ? 'high/rich in fibre' : 'source of fibre'}".`,
          evidence: `Verify whether the claim is based on a serving size or added isolated fibre.`,
        });
      }
      continue;
    }

    // 4. Low Fat / Fat Free
    if (/low\s+fat|fat[\s-]free|zero\s+fat|less\s+fat/i.test(norm)) {
      const fat = nutritionPer100.totalFatG;
      const isFree = /free|zero/i.test(norm);
      const target = isFree ? 0.5 : isBev ? 1.5 : 3;

      if (fat === null) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Total fat value is unavailable to assess this claim.',
          evidence: 'Missing total fat per 100 g/ml.',
        });
      } else if (fat <= target) {
        const highSugar = (nutritionPer100.totalSugarsG ?? 0) > (isBev ? 8 : 15);
        results.push({
          claim,
          verdict: highSugar ? 'qualified' : 'supported',
          verdictLabel: highSugar ? 'Qualified' : 'Supported by Label',
          summary: highSugar
            ? `Total fat is low (${fat} g), but total sugars are notable (${nutritionPer100.totalSugarsG} g per 100 ${isBev ? 'ml' : 'g'}).`
            : `Total fat is ${fat} g per 100 ${isBev ? 'ml' : 'g'}, consistent with the ≤${target} g threshold.`,
          evidence: `Total fat: ${fat} g / 100 ${isBev ? 'ml' : 'g'} (Codex/FSSAI context).`,
        });
      } else {
        results.push({
          claim,
          verdict: 'examine_closely',
          verdictLabel: 'Worth Checking',
          summary: `Total fat is ${fat} g per 100 ${isBev ? 'ml' : 'g'}, above the standard ≤${target} g reference threshold.`,
          evidence: 'Note: "less fat" or "light" claims are sometimes relative to a brand’s regular variant.',
        });
      }
      continue;
    }

    // 5. Multigrain / Whole Grain / Made with Atta / Whole Wheat
    if (/multigrain|multi[\s-]grain|whole\s*grain|whole\s*wheat|made\s+with\s+atta|100%\s*atta/i.test(norm)) {
      if (!ingText) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Ingredients list is needed to see the proportion and order of grains.',
          evidence: 'Missing ingredients list.',
        });
      } else {
        const startsWithRefined = /\b(refined wheat flour|maida|enriched wheat flour)\b/i.test(topTwo);
        const hasWholeFirst = /\b(whole wheat|atta|whole grain|oats|ragi|jowar|bajra|millet|barley)\b/i.test(ingredientsList[0] || '');

        if (hasWholeFirst && !startsWithRefined) {
          results.push({
            claim,
            verdict: 'supported',
            verdictLabel: 'Supported by Label',
            summary: 'A whole grain or atta appears as the leading ingredient.',
            evidence: `First ingredient: "${ingredientsList[0]}".`,
          });
        } else if (startsWithRefined) {
          results.push({
            claim,
            verdict: 'qualified',
            verdictLabel: 'Qualified',
            summary: 'Refined wheat flour (maida) appears near the very start of the ingredient list, meaning whole grains may form a smaller share.',
            evidence: `Leading ingredients: ${ingredientsList.slice(0, 3).join(', ')}.`,
          });
        } else {
          results.push({
            claim,
            verdict: 'qualified',
            verdictLabel: 'Qualified',
            summary: 'Multiple grains may be present, but exact grain percentages are not confirmed from the text.',
            evidence: `Leading ingredients: ${ingredientsList.slice(0, 3).join(', ') || 'See pack'}.`,
          });
        }
      }
      continue;
    }

    // 6. Natural / 100% Natural / No Preservatives
    if (/natural|no\s+preservatives|preservative[\s-]free|no\s+artificial/i.test(norm)) {
      if (!ingText) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Ingredients list is needed to inspect additives, colours, and preservatives.',
          evidence: 'Missing ingredients list.',
        });
      } else {
        const hasPreservatives = /\b(sodium benzoate|potassium sorbate|ins\s*211|ins\s*202|ins\s*250|ins\s*22\d|tbhq|ins\s*319|bha|bht)\b/i.test(ingText);
        const hasArtificial = /\b(artificial colou?r|synthetic food colou?r|artificial flavou?r|nature[\s-]identical|ins\s*102|ins\s*110|ins\s*122|ins\s*124|ins\s*129|ins\s*133|ins\s*150d|sucralose|aspartame|acesulfame)\b/i.test(ingText);
        const hasOtherAdditives = /\b(emulsifier|stabiliz?er|flavour enhancer|maltodextrin|ins\s*[3456]\d\d)\b/i.test(ingText);

        if (/preservative/i.test(norm) && hasPreservatives) {
          results.push({
            claim,
            verdict: 'examine_closely',
            verdictLabel: 'Worth Checking',
            summary: 'A preservative or synthetic antioxidant code was detected in the ingredient list.',
            evidence: 'Compare the specific additive role (preservative vs antioxidant) on the physical label.',
          });
        } else if (hasArtificial || hasPreservatives) {
          results.push({
            claim,
            verdict: 'examine_closely',
            verdictLabel: 'Worth Checking',
            summary: 'The ingredients list includes flavourings, colours, preservatives, or sweeteners worth reviewing alongside the claim.',
            evidence: 'Definitions of "natural" vary across jurisdictions; check individual ingredients below.',
          });
        } else if (hasOtherAdditives) {
          results.push({
            claim,
            verdict: 'qualified',
            verdictLabel: 'Qualified',
            summary: 'No classic synthetic preservatives or dyes flagged, though other processing additives are present.',
            evidence: 'Review the Ingredient Decoder section for each listed component.',
          });
        } else {
          results.push({
            claim,
            verdict: 'supported',
            verdictLabel: 'Supported by Label',
            summary: 'No obvious synthetic preservatives, colours, or artificial flavourings were detected.',
            evidence: 'Based on the readable ingredients list provided.',
          });
        }
      }
      continue;
    }

    // 7. Low Sodium / Low Salt
    if (/low\s+sodium|low\s+salt|reduced\s+salt|no\s+added\s+salt/i.test(norm)) {
      const sodium = nutritionPer100.sodiumMg ?? (nutritionPer100.saltG !== null ? nutritionPer100.saltG * 400 : null);
      if (sodium === null) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Sodium or salt value is missing.',
          evidence: 'Unable to verify low sodium/salt claim without nutrition figures.',
        });
      } else if (sodium <= 120) {
        results.push({
          claim,
          verdict: 'supported',
          verdictLabel: 'Supported by Label',
          summary: `Sodium is ${Math.round(sodium)} mg per 100 ${isBev ? 'ml' : 'g'}, meeting the ≤120 mg low-sodium reference.`,
          evidence: `Sodium: ${Math.round(sodium)} mg / 100 ${isBev ? 'ml' : 'g'} (Codex/FSSAI).`,
        });
      } else {
        results.push({
          claim,
          verdict: 'examine_closely',
          verdictLabel: 'Worth Checking',
          summary: `Sodium is ${Math.round(sodium)} mg per 100 ${isBev ? 'ml' : 'g'}, above the 120 mg "low sodium" benchmark.`,
          evidence: '"Reduced salt" claims are often relative to a brand’s standard product rather than strictly low sodium.',
        });
      }
      continue;
    }

    // 8. Baked (Not Fried)
    if (/baked|not\s+fried/i.test(norm)) {
      const fat = nutritionPer100.totalFatG;
      if (fat === null) {
        results.push({
          claim,
          verdict: 'insufficient_data',
          verdictLabel: 'Insufficient Data',
          summary: 'Total fat data is needed to add nutritional context to a baked claim.',
          evidence: 'Missing total fat per 100 g.',
        });
      } else if (fat <= 10) {
        results.push({
          claim,
          verdict: 'supported',
          verdictLabel: 'Supported by Label',
          summary: `Total fat is ${fat} g per 100 g, lower than typical deep-fried snacks (often 25–35 g).`,
          evidence: 'Check sodium and refined starch content too — baked snacks can still be energy-dense.',
        });
      } else {
        results.push({
          claim,
          verdict: 'qualified',
          verdictLabel: 'Qualified',
          summary: `Even if baked rather than fried, total fat is ${fat} g per 100 g — oil may still be sprayed or mixed in for flavour and crunch.`,
          evidence: `Total fat: ${fat} g / 100 g${nutritionPer100.saturatedFatG !== null ? ` · Saturated fat: ${nutritionPer100.saturatedFatG} g` : ''}.`,
        });
      }
      continue;
    }

    // Generic fallback for unrecognized marketing claims
    results.push({
      claim,
      verdict: 'insufficient_data',
      verdictLabel: 'Context Only',
      summary: 'No standardized rule is configured for this specific packaging claim yet.',
      evidence: 'Compare this statement directly against the ingredients list and nutrition indicators below.',
      limitationNote: 'Nutrigrade only flags claims when verifiable label criteria apply.',
    });
  }

  return results;
}
