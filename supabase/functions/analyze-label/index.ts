// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VALID_CATEGORIES = new Set([
  "general_food",
  "beverages",
  "fats_oils_nuts",
  "dairy_cheese",
  "red_meat_products",
  "cereals_grains",
  "snacks_confectionery",
  "baby_infant",
]);

function parseDataUrl(input: string): { mimeType: string; data: string } | null {
  const match = input.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;
  const mimeType = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
  const data = match[2].replace(/\s+/g, "");
  return { mimeType, data };
}

function toNullableNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 20000) {
    return value;
  }
  return null;
}

function sanitizeNutritionBlock(raw: Record<string, unknown> | null | undefined) {
  const src = raw ?? {};
  return {
    energyKcal: toNullableNumber(src.energyKcal),
    energyKj: toNullableNumber(src.energyKj),
    totalFatG: toNullableNumber(src.totalFatG),
    saturatedFatG: toNullableNumber(src.saturatedFatG),
    transFatG: toNullableNumber(src.transFatG),
    carbohydratesG: toNullableNumber(src.carbohydratesG),
    totalSugarsG: toNullableNumber(src.totalSugarsG),
    addedSugarsG: toNullableNumber(src.addedSugarsG),
    dietaryFibreG: toNullableNumber(src.dietaryFibreG),
    proteinG: toNullableNumber(src.proteinG),
    sodiumMg: toNullableNumber(src.sodiumMg),
    saltG: toNullableNumber(src.saltG),
    cholesterolMg: toNullableNumber(src.cholesterolMg),
    calciumMg: toNullableNumber(src.calciumMg),
    ironMg: toNullableNumber(src.ironMg),
    potassiumMg: toNullableNumber(src.potassiumMg),
  };
}

async function searchOpenFoodFactsImage(brand: string | null, productName: string | null, barcode: string | null): Promise<{ url: string; source: "open_food_facts" } | null> {
  try {
    if (barcode && /^\d{8,14}$/.test(barcode)) {
      const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=image_front_url,product_name,brands`, {
        headers: { "User-Agent": "Nutrigrade/1.0 (https://nutrigrade.app)" },
      });
      if (r.ok) {
        const j = await r.json();
        const url = j?.product?.image_front_url;
        if (typeof url === "string" && url.startsWith("https://")) {
          return { url, source: "open_food_facts" };
        }
      }
    }
    if (!productName) return null;
    const query = [brand, productName].filter(Boolean).join(" ").trim();
    if (query.length < 3) return null;
    const searchUrl = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&action=process&json=1&page_size=5&fields=product_name,brands,image_front_url`;
    const r = await fetch(searchUrl, {
      headers: { "User-Agent": "Nutrigrade/1.0 (https://nutrigrade.app)" },
    });
    if (!r.ok) return null;
    const j = await r.json();
    const products = Array.isArray(j?.products) ? j.products : [];
    const targetTokens = `${brand ?? ""} ${productName}`.toLowerCase().split(/\W+/).filter((t) => t.length > 2);

    let bestUrl: string | null = null;
    let bestScore = 0;

    for (const p of products) {
      if (typeof p?.image_front_url !== "string" || !p.image_front_url.startsWith("https://")) continue;
      const candidateText = `${p.brands ?? ""} ${p.product_name ?? ""}`.toLowerCase();
      const matched = targetTokens.filter((tok) => candidateText.includes(tok)).length;
      const ratio = targetTokens.length > 0 ? matched / targetTokens.length : 0;
      if (ratio >= 0.7 && ratio > bestScore) {
        bestScore = ratio;
        bestUrl = p.image_front_url;
      }
    }
    return bestUrl ? { url: bestUrl, source: "open_food_facts" } : null;
  } catch {
    return null;
  }
}

const EXTRACTION_SYSTEM_PROMPT = `You are Nutrigrade's strict, evidence-only food label extraction engine.
Your job is ONLY to read the supplied packaged food images and return structured JSON matching the schema.
DO NOT assign a nutritional grade (A/B/C/D). A separate deterministic scoring engine does that.

STRICT ACCURACY RULES:
1. Extract ONLY what is visibly printed on the packaging. Never invent ingredients, nutrition numbers, brands, or marketing claims.
2. If a value is missing, cropped, blurry, or uncertain, return null (DO NOT return 0 unless the label explicitly prints 0).
3. Carefully distinguish per-100g / per-100ml columns from per-serving columns!
   - Put per-100g or per-100ml values in nutritionPer100.
   - Put per-serving values in nutritionPerServing.
   - Preserve exact units: energyKcal (kcal), energyKj (kJ), fats/carbs/sugars/fibre/protein/salt in grams (g), sodium/cholesterol/calcium/iron/potassium in milligrams (mg).
   - If sodium is printed in g, convert to mg (multiply by 1000). If energy is only printed in kJ, set energyKcal to null and fill energyKj.
4. For Indian FSSAI labels: separately extract "Added Sugars" into addedSugarsG when printed.
5. Check image quality honestly: if text is blurry, poorly lit, skewed, glary, or incomplete, set overallReadable=false and explain in issues & guidance.
6. Record every uncertainty in the uncertainties array and every unreadable/missing key item in missingFields.
7. Extract visible front-of-pack marketing claims verbatim (e.g., "High Protein", "No Added Sugar", "Multigrain", "100% Natural", "Rich in Fibre", "Low Fat", "Baked Not Fried").
8. Classify category conservatively: general_food, beverages, fats_oils_nuts, dairy_cheese, red_meat_products, cereals_grains, snacks_confectionery, or baby_infant.
9. Respond with ONLY valid JSON — no markdown fences or extra text.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    productName: { type: "STRING", nullable: true },
    brand: { type: "STRING", nullable: true },
    variant: { type: "STRING", nullable: true },
    barcode: { type: "STRING", nullable: true },
    category: {
      type: "STRING",
      enum: [
        "general_food",
        "beverages",
        "fats_oils_nuts",
        "dairy_cheese",
        "red_meat_products",
        "cereals_grains",
        "snacks_confectionery",
        "baby_infant",
      ],
    },
    isWater: { type: "BOOLEAN" },
    ingredientsRaw: { type: "STRING", nullable: true },
    ingredientsList: { type: "ARRAY", items: { type: "STRING" } },
    allergensDeclared: { type: "ARRAY", items: { type: "STRING" } },
    mayContainAllergens: { type: "ARRAY", items: { type: "STRING" } },
    marketingClaims: { type: "ARRAY", items: { type: "STRING" } },
    nutritionBasis: { type: "STRING", enum: ["per_100g", "per_100ml", "per_serving", "unknown"] },
    servingSizeText: { type: "STRING", nullable: true },
    servingSizeValue: { type: "NUMBER", nullable: true },
    servingSizeUnit: { type: "STRING", nullable: true },
    fruitsVegLegumesPercent: { type: "NUMBER", nullable: true },
    nonSugarSweetenerPresent: { type: "BOOLEAN" },
    nutritionPer100: {
      type: "OBJECT",
      properties: {
        energyKcal: { type: "NUMBER", nullable: true },
        energyKj: { type: "NUMBER", nullable: true },
        totalFatG: { type: "NUMBER", nullable: true },
        saturatedFatG: { type: "NUMBER", nullable: true },
        transFatG: { type: "NUMBER", nullable: true },
        carbohydratesG: { type: "NUMBER", nullable: true },
        totalSugarsG: { type: "NUMBER", nullable: true },
        addedSugarsG: { type: "NUMBER", nullable: true },
        dietaryFibreG: { type: "NUMBER", nullable: true },
        proteinG: { type: "NUMBER", nullable: true },
        sodiumMg: { type: "NUMBER", nullable: true },
        saltG: { type: "NUMBER", nullable: true },
        cholesterolMg: { type: "NUMBER", nullable: true },
        calciumMg: { type: "NUMBER", nullable: true },
        ironMg: { type: "NUMBER", nullable: true },
        potassiumMg: { type: "NUMBER", nullable: true },
      },
    },
    nutritionPerServing: {
      type: "OBJECT",
      nullable: true,
      properties: {
        energyKcal: { type: "NUMBER", nullable: true },
        energyKj: { type: "NUMBER", nullable: true },
        totalFatG: { type: "NUMBER", nullable: true },
        saturatedFatG: { type: "NUMBER", nullable: true },
        transFatG: { type: "NUMBER", nullable: true },
        carbohydratesG: { type: "NUMBER", nullable: true },
        totalSugarsG: { type: "NUMBER", nullable: true },
        addedSugarsG: { type: "NUMBER", nullable: true },
        dietaryFibreG: { type: "NUMBER", nullable: true },
        proteinG: { type: "NUMBER", nullable: true },
        sodiumMg: { type: "NUMBER", nullable: true },
        saltG: { type: "NUMBER", nullable: true },
      },
    },
    uncertainties: { type: "ARRAY", items: { type: "STRING" } },
    missingFields: { type: "ARRAY", items: { type: "STRING" } },
    imageQuality: {
      type: "OBJECT",
      properties: {
        overallReadable: { type: "BOOLEAN" },
        clarityScore: { type: "NUMBER" },
        issues: { type: "ARRAY", items: { type: "STRING" } },
        guidance: { type: "STRING", nullable: true },
      },
    },
  },
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({
          code: "GEMINI_NOT_CONFIGURED",
          error:
            "AI label analysis requires GEMINI_API_KEY to be configured as a Supabase Edge Function secret. Barcode scanning and manual entry remain available.",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const productViewImages: string[] = Array.isArray(body.productViewImages)
      ? body.productViewImages.slice(0, 3)
      : body.productViewImage
      ? [body.productViewImage]
      : [];
    const labelImages: string[] = Array.isArray(body.labelImages) ? body.labelImages.slice(0, 6) : [];
    const hintBarcode = typeof body.hintBarcode === "string" ? body.hintBarcode.trim() : null;

    if (productViewImages.length === 0 && labelImages.length === 0) {
      return new Response(
        JSON.stringify({ error: "Please upload at least one product or label image." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parts: Array<Record<string, unknown>> = [
      {
        text: `Analyze the following packaged food images.${hintBarcode ? ` Hint barcode: ${hintBarcode}.` : ""}\nFirst come ${productViewImages.length} Product View image(s) (front/packaging), followed by ${labelImages.length} Label Information image(s) (ingredients, nutrition facts, allergens). Extract strictly what is printed.`,
      },
    ];

    for (const raw of [...productViewImages, ...labelImages]) {
      if (typeof raw !== "string") continue;
      const parsed = parseDataUrl(raw);
      if (!parsed) {
        return new Response(
          JSON.stringify({ error: "Unsupported image format. Please use JPEG, PNG, or WebP." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      // Reject huge single images (> ~5.5MB base64)
      if (parsed.data.length > 7_500_000) {
        return new Response(
          JSON.stringify({ error: "One of the images is too large. Please upload a smaller image." }),
          { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      parts.push({
        inline_data: {
          mime_type: parsed.mimeType,
          data: parsed.data,
        },
      });
    }

    const modelsToTry = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-2.5-flash"];
    let geminiResp: Response | null = null;
    let lastStatus = 0;
    let lastMessage = "";
    let modelUsed = "";

    for (const modelName of modelsToTry) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: EXTRACTION_SYSTEM_PROMPT }] },
            contents: [{ role: "user", parts }],
            generationConfig: {
              temperature: 0.05,
              responseMimeType: "application/json",
              responseSchema: RESPONSE_SCHEMA,
            },
          }),
        }
      );

      if (resp.ok) {
        geminiResp = resp;
        modelUsed = modelName;
        break;
      }

      lastStatus = resp.status;
      const errText = await resp.text();
      lastMessage = errText.slice(0, 260);
      console.error(`Gemini API error (${modelName}):`, resp.status, errText);

      // Only fall back to the next model on 404/503/429
      if (![404, 503, 429].includes(resp.status)) {
        return new Response(
          JSON.stringify({
            code: "GEMINI_API_ERROR",
            error: "The AI vision service rejected the request. Please verify your Gemini API key and try again.",
            status: resp.status,
            detail: lastMessage,
          }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
    }

    if (!geminiResp) {
      return new Response(
        JSON.stringify({
          code: "GEMINI_API_ERROR",
          error: "The AI vision service could not analyze these images right now. Please try again or use barcode lookup.",
          status: lastStatus,
          detail: lastMessage,
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const geminiJson = await geminiResp.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return new Response(
        JSON.stringify({ error: "AI did not return structured extraction output. Please retake clearer photos." }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const parsed = JSON.parse(rawText);
    const category = VALID_CATEGORIES.has(parsed.category) ? parsed.category : "general_food";
    const servingUnit = parsed.servingSizeUnit === "g" || parsed.servingSizeUnit === "ml" ? parsed.servingSizeUnit : null;
    const barcode = (typeof parsed.barcode === "string" && parsed.barcode.replace(/\D/g, "")) || hintBarcode || null;

    // Product image retrieval hierarchy:
    // 1. Check Supabase catalog match -> 2. Open Food Facts exact match -> 3. User Product View fallback
    let matchedImageUrl: string | null = null;
    let imageSource: "catalog" | "open_food_facts" | "user_uploaded" | "placeholder" = "placeholder";

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (supabaseUrl && serviceRoleKey && (barcode || parsed.productName)) {
      const sb = createClient(supabaseUrl, serviceRoleKey);
      if (barcode) {
        const { data: cached } = await sb
          .from("products")
          .select("image_url, image_source")
          .eq("barcode", barcode)
          .maybeSingle();
        if (cached?.image_url) {
          matchedImageUrl = cached.image_url;
          imageSource = cached.image_source === "catalog" ? "catalog" : "open_food_facts";
        }
      }
    }

    if (!matchedImageUrl) {
      const offImg = await searchOpenFoodFactsImage(parsed.brand ?? null, parsed.productName ?? null, barcode);
      if (offImg) {
        matchedImageUrl = offImg.url;
        imageSource = offImg.source;
      } else if (productViewImages.length > 0) {
        imageSource = "user_uploaded";
      }
    }

    const extracted = {
      productName: typeof parsed.productName === "string" ? parsed.productName.trim() : null,
      brand: typeof parsed.brand === "string" ? parsed.brand.trim() : null,
      variant: typeof parsed.variant === "string" ? parsed.variant.trim() : null,
      barcode,
      category,
      isWater: Boolean(parsed.isWater),
      ingredientsRaw: typeof parsed.ingredientsRaw === "string" ? parsed.ingredientsRaw.trim() : null,
      ingredientsList: Array.isArray(parsed.ingredientsList)
        ? parsed.ingredientsList.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      allergensDeclared: Array.isArray(parsed.allergensDeclared)
        ? parsed.allergensDeclared.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      mayContainAllergens: Array.isArray(parsed.mayContainAllergens)
        ? parsed.mayContainAllergens.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      marketingClaims: Array.isArray(parsed.marketingClaims)
        ? parsed.marketingClaims.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      nutritionBasis: ["per_100g", "per_100ml", "per_serving", "unknown"].includes(parsed.nutritionBasis)
        ? parsed.nutritionBasis
        : "unknown",
      servingSizeText: typeof parsed.servingSizeText === "string" ? parsed.servingSizeText.trim() : null,
      servingSizeValue: toNullableNumber(parsed.servingSizeValue),
      servingSizeUnit: servingUnit,
      fruitsVegLegumesPercent: toNullableNumber(parsed.fruitsVegLegumesPercent),
      nonSugarSweetenerPresent: Boolean(parsed.nonSugarSweetenerPresent),
      nutritionPer100: sanitizeNutritionBlock(parsed.nutritionPer100),
      nutritionPerServing: parsed.nutritionPerServing ? sanitizeNutritionBlock(parsed.nutritionPerServing) : null,
      uncertainties: Array.isArray(parsed.uncertainties)
        ? parsed.uncertainties.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      missingFields: Array.isArray(parsed.missingFields)
        ? parsed.missingFields.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      imageQuality: parsed.imageQuality
        ? {
            overallReadable: Boolean(parsed.imageQuality.overallReadable),
            clarityScore: Math.max(0, Math.min(100, Number(parsed.imageQuality.clarityScore) || 70)),
            issues: Array.isArray(parsed.imageQuality.issues)
              ? parsed.imageQuality.issues.map((s: unknown) => String(s).trim()).filter(Boolean)
              : [],
            guidance: typeof parsed.imageQuality.guidance === "string" ? parsed.imageQuality.guidance : undefined,
          }
        : undefined,
      source: "label_ai",
      productImageUrl: matchedImageUrl,
      imageSource,
    };

    return new Response(JSON.stringify({ extracted, modelUsed }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("analyze-label error:", err);
    return new Response(
      JSON.stringify({ error: "Unexpected error during label analysis. Please try again." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
