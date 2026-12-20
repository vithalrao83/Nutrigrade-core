import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v) && v >= 0) return Number(v.toFixed(3));
  if (typeof v === "string" && v.trim() !== "") {
    const parsed = Number(v);
    if (Number.isFinite(parsed) && parsed >= 0) return Number(parsed.toFixed(3));
  }
  return null;
}

function inferCategory(categoriesTags: string[], productName: string): string {
  const joined = `${categoriesTags.join(" ")} ${productName}`.toLowerCase();
  if (/\b(beverages|drinks|sodas|colas|juices|waters|milks|tea-beverages|coffee-drinks|energy-drinks)\b/.test(joined)) {
    return "beverages";
  }
  if (/\b(fats|oils|butter|ghee|margarine|nuts|seeds|olive-oils)\b/.test(joined)) {
    return "fats_oils_nuts";
  }
  if (/\b(cheeses|paneer|dairy-desserts|yogurts)\b/.test(joined)) {
    return "dairy_cheese";
  }
  if (/\b(snacks|biscuits|cookies|chocolates|confectionery|chips|crisps|noodles|namkeen|sweets|candies)\b/.test(joined)) {
    return "snacks_confectionery";
  }
  if (/\b(cereals|oats|breads|flours|grains|pasta|rice|atta)\b/.test(joined)) {
    return "cereals_grains";
  }
  if (/\b(baby-foods|infant)\b/.test(joined)) {
    return "baby_infant";
  }
  return "general_food";
}

function parseServing(servingSize: string | null): { value: number | null; unit: "g" | "ml" | null } {
  if (!servingSize) return { value: null, unit: null };
  const match = servingSize.match(/(\d+(?:\.\d+)?)\s*(g|gm|gms|ml)\b/i);
  if (!match) return { value: null, unit: null };
  const value = Number(match[1]);
  const unit = match[2].toLowerCase().startsWith("m") ? "ml" : "g";
  return Number.isFinite(value) && value > 0 ? { value, unit } : { value: null, unit: null };
}

function cleanAllergenTag(tag: string): string {
  return tag
    .replace(/^[a-z]{2}:/i, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    let barcode = "";
    if (req.method === "GET") {
      barcode = (new URL(req.url).searchParams.get("barcode") ?? "").replace(/\D/g, "");
    } else {
      const body = await req.json();
      barcode = String(body.barcode ?? "").replace(/\D/g, "");
    }

    if (!/^\d{8,14}$/.test(barcode)) {
      return new Response(
        JSON.stringify({ error: "Please enter a valid 8 to 14 digit barcode number." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const sb = supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

    // 1. Query Open Food Facts v2 API (India-friendly world endpoint)
    const offResp = await fetch(
      `https://world.openfoodfacts.org/api/v0/product/${barcode}.json`,
      { headers: { "User-Agent": "Nutrigrade/1.0 (https://nutrigrade.app)" } }
    );

    if (offResp.status === 404) {
      return new Response(
        JSON.stringify({
          found: false,
          barcode,
          reason: "This barcode was not found in Open Food Facts. You can scan the product label instead.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!offResp.ok) {
      return new Response(
        JSON.stringify({
          found: false,
          barcode,
          reason: "Product database temporarily unavailable. Try AI label scanning instead.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const offJson = await offResp.json();
    if (offJson?.status !== 1 || !offJson?.product) {
      return new Response(
        JSON.stringify({
          found: false,
          barcode,
          reason: "This barcode was not found in Open Food Facts. You can scan the product label instead.",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const p = offJson.product;
    const nutr = p.nutriments ?? {};
    const productName = (p.product_name_en || p.product_name || "").trim() || null;
    const brand = (p.brands || "").split(",")[0]?.trim() || null;
    const categoryTags: string[] = Array.isArray(p.categories_tags) ? p.categories_tags : [];
    const category = inferCategory(categoryTags, productName ?? "");
    const ingredientsRaw = (p.ingredients_text_en || p.ingredients_text || "").trim() || null;
    const servingSizeText = typeof p.serving_size === "string" ? p.serving_size.trim() : null;
    const parsedServing = parseServing(servingSizeText);

    // Strictly preserve per_100g/ml vs per_serving without fabricating missing zeros
    const sodiumRawG = num(nutr.sodium_100g);
    const nutritionPer100 = {
      energyKcal: num(nutr["energy-kcal_100g"]),
      energyKj: num(nutr.energy_100g ?? nutr["energy-kj_100g"]),
      totalFatG: num(nutr.fat_100g),
      saturatedFatG: num(nutr["saturated-fat_100g"]),
      transFatG: num(nutr["trans-fat_100g"]),
      carbohydratesG: num(nutr.carbohydrates_100g),
      totalSugarsG: num(nutr.sugars_100g),
      addedSugarsG: num(nutr["added-sugars_100g"]),
      dietaryFibreG: num(nutr.fiber_100g),
      proteinG: num(nutr.proteins_100g),
      sodiumMg: sodiumRawG !== null ? Math.round(sodiumRawG * 1000) : null,
      saltG: num(nutr.salt_100g),
      cholesterolMg: num(nutr.cholesterol_100g) !== null ? Math.round(num(nutr.cholesterol_100g)! * 1000) : null,
      calciumMg: num(nutr.calcium_100g) !== null ? Math.round(num(nutr.calcium_100g)! * 1000) : null,
      ironMg: num(nutr.iron_100g) !== null ? Number((num(nutr.iron_100g)! * 1000).toFixed(2)) : null,
      potassiumMg: num(nutr.potassium_100g) !== null ? Math.round(num(nutr.potassium_100g)! * 1000) : null,
    };

    const hasServing = num(nutr["energy-kcal_serving"]) !== null || num(nutr.sugars_serving) !== null;
    const nutritionPerServing = hasServing
      ? {
          energyKcal: num(nutr["energy-kcal_serving"]),
          energyKj: num(nutr["energy-kj_serving"]),
          totalFatG: num(nutr.fat_serving),
          saturatedFatG: num(nutr["saturated-fat_serving"]),
          carbohydratesG: num(nutr.carbohydrates_serving),
          totalSugarsG: num(nutr.sugars_serving),
          addedSugarsG: num(nutr["added-sugars_serving"]),
          dietaryFibreG: num(nutr.fiber_serving),
          proteinG: num(nutr.proteins_serving),
          sodiumMg: num(nutr.sodium_serving) !== null ? Math.round(num(nutr.sodium_serving)! * 1000) : null,
          saltG: num(nutr.salt_serving),
        }
      : null;

    const missingFields: string[] = [];
    if (nutritionPer100.energyKcal === null && nutritionPer100.energyKj === null) missingFields.push("Energy");
    if (nutritionPer100.totalSugarsG === null) missingFields.push("Total sugars");
    if (category !== "beverages" && nutritionPer100.saturatedFatG === null) missingFields.push("Saturated fat");
    if (category !== "beverages" && nutritionPer100.saltG === null && nutritionPer100.sodiumMg === null) {
      missingFields.push("Sodium / salt");
    }
    if (!ingredientsRaw) missingFields.push("Ingredients list");

    const imageUrl =
      typeof p.image_front_url === "string" && p.image_front_url.startsWith("https://")
        ? p.image_front_url
        : typeof p.image_url === "string" && p.image_url.startsWith("https://")
        ? p.image_url
        : null;

    const isBeverage = category === "beverages" || p.nutrition_data_per === "100ml";
    const isWater = /\b(mineral water|drinking water|spring water|packaged drinking water)\b/i.test(`${categoryTags.join(" ")} ${productName ?? ""}`);

    const allergensDeclared = Array.isArray(p.allergens_tags)
      ? Array.from(new Set(p.allergens_tags.map((t: string) => cleanAllergenTag(String(t)))))
      : [];
    const mayContainAllergens = Array.isArray(p.traces_tags)
      ? Array.from(new Set(p.traces_tags.map((t: string) => cleanAllergenTag(String(t)))))
      : [];

    const extracted = {
      productName,
      brand,
      variant: typeof p.quantity === "string" ? p.quantity.trim() : null,
      barcode,
      category,
      isWater,
      ingredientsRaw,
      ingredientsList: [],
      allergensDeclared,
      mayContainAllergens,
      marketingClaims: [],
      nutritionBasis: isBeverage ? "per_100ml" : "per_100g",
      servingSizeText,
      servingSizeValue: parsedServing.value,
      servingSizeUnit: parsedServing.unit,
      fruitsVegLegumesPercent: num(
        nutr["fruits-vegetables-nuts-estimate-from-ingredients_100g"] ??
          p["fruits-vegetables-nuts-estimate-from-ingredients_100g"]
      ),
      nutritionPer100,
      nutritionPerServing,
      uncertainties: [
        "Retrieved from Open Food Facts (community-maintained database). Verify values against your physical packaging.",
      ],
      missingFields,
      source: "barcode_lookup",
      sourceUrl: `https://world.openfoodfacts.org/product/${barcode}`,
      productImageUrl: imageUrl,
      imageSource: imageUrl ? "open_food_facts" : "placeholder",
    };

    // Cache cleanly in public.products (best-effort)
    if (sb && productName) {
      await sb.from("products").upsert(
        {
          barcode,
          product_name: productName,
          brand,
          variant: extracted.variant,
          category,
          image_url: imageUrl,
          image_source: imageUrl ? "open_food_facts" : "placeholder",
          ingredients_raw: ingredientsRaw,
          allergens_declared: allergensDeclared,
          nutrition_basis: extracted.nutritionBasis,
          serving_size_text: servingSizeText,
          nutrition_per_100: nutritionPer100,
          nutrition_per_serving: nutritionPerServing ?? {},
          source: "open_food_facts",
          source_url: extracted.sourceUrl,
          verified: false,
        },
        { onConflict: "barcode" }
      );
    }

    return new Response(JSON.stringify({ found: true, extracted }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("lookup-barcode error:", err);
    return new Response(
      JSON.stringify({ error: "Could not complete barcode lookup right now." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
