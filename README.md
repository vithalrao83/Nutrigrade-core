# Nutrigrade

**Decode Your Food. Own Your Choices.**

Nutrigrade is a modern, responsive, AI-powered food label intelligence platform that helps consumers understand packaged food products through clear, explainable, and scientifically grounded insights — with particular attention to Indian (FSSAI) and global grocery labels.

---

## Core Architecture

Nutrigrade separates **label reading** from **nutritional grading**:

1. **Layer 1 — AI-Powered Label Extraction (Primary)**
   - Users capture or upload photos of **Product View** (front packaging) and one or more **Label Information** images (ingredients, nutrition facts, allergens).
   - Client-side quality checks evaluate sharpness, resolution, and lighting before submission.
   - A Supabase Edge Function (`analyze-label`) calls **Gemini Multimodal Vision** strictly for structured extraction (`null` for missing/unreadable fields, never guessing `0`, preserving `per_100g/ml` vs `per_serving`).
2. **Layer 2 — Barcode Lookup (Secondary)**
   - Camera barcode scanning (`html5-qrcode`) and manual EAN/UPC entry query **Open Food Facts** via the `lookup-barcode` Edge Function and cache records in Postgres.
   - Missing barcodes seamlessly fall back to AI label scanning.
3. **Layer 3 — Deterministic Scoring Engine & User Confirmation**
   - A standalone, unit-tested TypeScript engine (`src/lib/scoring/`) calculates grades and indicators using **Nutri-Score 2023**, **WHO**, **Codex**, and **FSSAI / ICMR-NIN** reference principles.
   - General-purpose AI models never decide the final grade.
   - Users can review and correct extracted values to immediately recalculate the grade.

---

## Key Features

- **Primary AI Label Scanner**
  - Dual flexible upload categories (**Product View** and multi-photo **Label Information**)
  - Camera capture (native on mobile, live webcam modal on desktop) + gallery upload
  - Enlarged image preview, confirm/done, retake, and replace controls keeping all thumbnails visible
  - Real-stage animated analysis loader
- **Explainable Nutritional Grading**
  - **A**: Better nutritional profile
  - **B**: Generally good nutritional profile
  - **C**: Consider limiting frequency or portion size
  - **D**: Less favourable nutritional profile *(reflects nutritional profile only — never food safety)*
  - **Not Enough Information**: Withheld honestly when required nutrition values are missing
- **Visual Nutrient Scales & Separate Indicators**
  - Category-aware horizontal scales for Total Sugars, Added Sugars (FSSAI), Saturated Fat, Salt/Sodium, Total Fat, Dietary Fibre, and Protein with direction-aware color coding
  - **NOVA Processing Classification (1–4)** kept strictly separate from the A–D grade
  - **Ingredient Alerts** separating declared allergens from general ingredient observations and regulatory notes
  - **Extraction Confidence Score (0–100%)** with factor breakdown and internal consistency checks
- **Marketing Claims vs Label Reality**
  - Evaluates packaging claims (*High Protein*, *No Added Sugar*, *Multigrain*, *Low Fat*, *Rich in Fibre*, *Natural*, *Low Sodium*, *Baked*) against actual label evidence without accusing manufacturers of false advertising
- **Two-Level Results Experience**
  - **Quick Analysis** (default) for fast everyday comprehension
  - **Explore Detailed Analysis** (expandable) featuring Recharts macro visualization, side-by-side nutrition table, searchable Ingredient Decoder (INS/E codes & common ingredients), deterministic scoring breakdown, confidence audit, and limitations
- **Optional Auth & Scan History**
  - Scan anonymously with private browser history; optionally sign in via Supabase Auth to sync scan history across devices
- **Light & Dark Mode** with full responsive layouts for mobile, tablet, and desktop
- **About Nutrigrade & Methodology** (complete A–H reference guide) and **Contact** form backed by Supabase

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Recharts, `html5-qrcode`
- **Backend & Database:** Supabase (Postgres with Row-Level Security, Auth, Edge Functions)
- **AI Vision (Server-Side Only):** Google Gemini API (`GEMINI_API_KEY` stored in Supabase Edge Function secrets)
- **Secondary Product Data:** Open Food Facts API
- **Testing:** Vitest

---

## Project Structure

```text
├── src/
│   ├── components/         # Reusable UI (Logo, Navbar, GradeBadge, NutrientScale, AnalysisLoader, ImageReviewModal)
│   ├── pages/              # Home, Scanner, Results, About, Contact, History
│   └── lib/
│       ├── scoring/        # Pure deterministic scoring engine, NOVA, allergens, claims, glossary & Vitest tests
│       ├── analysisApi.ts  # Edge Function API client
│       ├── imageQuality.ts # Client-side sharpness & brightness checker
│       ├── historyStore.ts # Local anonymous + Supabase Auth synced history
│       ├── auth.tsx        # Optional Supabase Auth provider
│       └── theme.tsx       # Dark/Light theme provider
└── supabase/
    ├── migrations/         # Postgres schema & RLS policies
    └── functions/
        ├── analyze-label/  # Multimodal Gemini label extraction (API key stays server-side)
        └── lookup-barcode/ # Open Food Facts lookup & catalog caching
```

---

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure public frontend environment variables**
   Copy `.env.example` to `.env` and fill in your Supabase public credentials:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```
   > Never place `GEMINI_API_KEY` or `service_role` keys in `.env` or any `VITE_` variable.

3. **Set the Gemini API key as a Supabase Edge Function secret**
   ```bash
   supabase secrets set GEMINI_API_KEY=your_gemini_api_key --project-ref YOUR_PROJECT_REF
   ```

4. **Run tests, typecheck, and dev server**
   ```bash
   npm test
   npm run typecheck
   npm run dev
   ```

5. **Production build**
   ```bash
   npm run build
   ```

---

## Disclaimer

Nutrigrade provides informational nutritional analysis only. Grades reflect overall nutritional composition per 100 g / 100 ml based on published reference criteria (Nutri-Score 2023, WHO, Codex, FSSAI/ICMR-NIN) and are **not** medical diagnoses, allergy guarantees, or food safety certifications. Always verify allergen declarations and ingredient lists on the physical packaging.
