import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Factory,
  FileSearch,
  FlaskConical,
  HelpCircle,
  Scale,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { GradeBadge } from '../components/GradeBadge';

const SECTIONS = [
  { id: 'what', label: 'What is Nutrigrade?' },
  { id: 'workflow', label: 'How We Analyse Food' },
  { id: 'grading', label: 'A–D Grading System' },
  { id: 'indicators', label: 'Nutritional Indicators' },
  { id: 'nova', label: 'NOVA Processing' },
  { id: 'alerts', label: 'Ingredient Alerts' },
  { id: 'confidence', label: 'Confidence Scores' },
  { id: 'claims', label: 'Marketing Claims' },
];

const PIPELINE = [
  { step: '1', title: 'Product identification', role: 'AI', desc: 'Identifies brand, product name, variant, and category from the Product View image.' },
  { step: '2', title: 'Label image processing', role: 'AI + Client', desc: 'Client checks sharpness & lighting before sending photos to multimodal vision.' },
  { step: '3', title: 'Ingredient extraction', role: 'AI', desc: 'Reads ingredients list, INS/E codes, allergen boxes, and “may contain” advisories verbatim.' },
  { step: '4', title: 'Nutrition extraction', role: 'AI', desc: 'Extracts exact numbers and units while keeping per-100g/ml separate from per-serving.' },
  { step: '5', title: 'Validation & structuring', role: 'Rules', desc: 'Runs energy-vs-macros, sat-fat-vs-fat, and salt/sodium consistency checks.' },
  { step: '6', title: 'Deterministic scoring', role: 'Rules', desc: 'Applies Nutri-Score 2023 points tables to produce the final A–D grade (or withholds it).' },
  { step: '7', title: 'Additional indicators', role: 'Rules', desc: 'Generates nutrient scales, NOVA group (separate), alerts, and marketing claim reviews.' },
  { step: '8', title: 'Explainable results', role: 'UI', desc: 'Presents quick visual takeaways by default, with full ingredient & score audit expandable.' },
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      {/* Intro Header */}
      <div className="max-w-3xl">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--brand-soft)',
            borderColor: 'var(--brand-soft-border)',
            color: 'var(--brand-text)',
          }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          Methodology &amp; Transparency
        </span>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
          About Nutrigrade
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
          Nutrigrade is an AI-powered food label intelligence platform designed to make packaged food information
          clear, honest, and easy to understand — with particular attention to Indian (FSSAI) and global grocery labels.
        </p>
      </div>

      {/* Quick Anchor Pills */}
      <nav aria-label="About sections" className="mt-8 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a
            key={s.id}
            href={`#${s.id}`}
            className="btn-secondary rounded-full px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--brand-text)]"
          >
            {s.label}
          </a>
        ))}
      </nav>

      <div className="mt-10 space-y-12">
        {/* A. What is Nutrigrade? */}
        <section id="what" className="scroll-mt-24 surface-card rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">A. What is Nutrigrade?</h2>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            <p>
              Packaged food labels often hide crucial information behind tiny fonts, unfamiliar additive codes (like{' '}
              <span className="font-mono text-xs">INS 627</span> or <span className="font-mono text-xs">INS 319</span>),
              inconsistent serving sizes, and bold front-of-pack marketing claims.
            </p>
            <p>
              Our mission is simple: <strong>Decode Your Food. Own Your Choices.</strong> By combining multimodal AI
              reading with a deterministic, science-based scoring engine, Nutrigrade translates complicated packaging
              into plain language — without inventing missing numbers or making unsupported health claims.
            </p>
            <p>
              We focus especially on everyday Indian grocery products (supporting FSSAI added-sugar declarations, atta vs
              maida, local snack categories, and INS additive codes) while remaining compatible with packaged foods
              worldwide.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/scan" className="btn-brand inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold">
              <ScanLine className="h-4 w-4" />
              Try the Scanner
            </Link>
            <Link to="/contact" className="btn-secondary inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold">
              Contact Us
            </Link>
          </div>
        </section>

        {/* B. How Does Nutrigrade Analyse Food? */}
        <section id="workflow" className="scroll-mt-24">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-6 w-6 text-[var(--brand)]" />
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              B. How Does Nutrigrade Analyse Food?
            </h2>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)]">
            Nutrigrade uses a <strong>hybrid AI + deterministic rule-based architecture</strong>. AI handles visual
            understanding and text extraction, while transparent mathematical rules calculate the final grade and
            indicators. A general-purpose language model is never allowed to assign the grade by opinion.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE.map((item) => (
              <div key={item.step} className="surface-card rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--brand-soft)] font-mono text-xs font-bold text-[var(--brand-text)]">
                    {item.step}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      item.role === 'Rules'
                        ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                        : 'bg-[var(--brand-soft)] text-[var(--brand-text)]'
                    }`}
                  >
                    {item.role}
                  </span>
                </div>
                <h3 className="mt-3 font-display text-sm font-bold text-[var(--text-primary)]">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <FileSearch className="h-4 w-4 text-[var(--brand)]" />
                Role of AI (Layer 1)
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Reads packaging photos, locates ingredients and nutrition tables across varied layouts, preserves
                original units, detects marketing claims, and honestly marks unreadable items as missing/uncertain.
              </p>
            </div>
            <div className="surface-card rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                <FlaskConical className="h-4 w-4 text-[var(--brand)]" />
                Role of Deterministic Engine
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                Runs identical, auditable calculations every time. Normalizes units carefully, checks internal
                consistency, assigns A–D grades via published thresholds, classifies NOVA markers, and audits claims.
              </p>
            </div>
          </div>
        </section>

        {/* C. Understanding the Nutrigrade System */}
        <section id="grading" className="scroll-mt-24 surface-card rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            C. Understanding the Nutrigrade System
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Grades are based on category-aware nutritional profiling adapted from the updated{' '}
            <strong>Nutri-Score 2023 Scientific Committee algorithm</strong> (evaluating energy, total sugars, saturated
            fat, and salt as negative points, balanced against dietary fibre, protein, and fruit/vegetable/legume content
            as positive points per 100 g or 100 ml).
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {[
              { g: 'A' as const, title: 'Better nutritional profile', desc: 'Solid balance with low nutrients to limit and helpful positive components (e.g., plain oats, plain water, unsweetened whole foods).' },
              { g: 'B' as const, title: 'Generally good nutritional profile', desc: 'Favourable overall composition with moderate sugar, salt, or saturated fat.' },
              { g: 'C' as const, title: 'Consider limiting frequency or portion size', desc: 'Moderate-to-high energy density or nutrients to limit — best balanced with whole foods across the day.' },
              { g: 'D' as const, title: 'Less favourable nutritional profile', desc: 'High levels of sugar, saturated fat, sodium, or energy density. Enjoy occasionally and mindfully.' },
            ].map((item) => (
              <div key={item.g} className="flex items-start gap-3.5 rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
                <GradeBadge grade={item.g} size="lg" showRing={false} />
                <div>
                  <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Grade {item.g} — {item.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-start gap-3.5 rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <GradeBadge grade="INSUFFICIENT" size="md" showRing={false} />
            <div>
              <div className="font-display text-sm font-bold text-[var(--text-primary)]">Not Enough Information</div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Displayed whenever core nutrients (energy, sugar, saturated fat, or sodium/salt for solids) are missing
                or unreadable. We never silently assume missing values equal zero.
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-300/70 bg-amber-50/70 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <strong>Important distinction:</strong> Nutrigrade measures <em>nutritional profile</em>, not food safety
              or medical suitability. A Grade D product (such as butter, salted snacks, or desserts) is not “unsafe” — it
              simply has a less favourable balance of nutrients to limit per 100 g.
            </p>
          </div>
        </section>

        {/* D. Understanding Nutritional Indicators */}
        <section id="indicators" className="scroll-mt-24 surface-card rounded-3xl p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            D. Understanding Nutritional Indicators
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            Visual horizontal scales use established reference cutoffs (UK FSA / Codex / WHO / FSSAI). Notice that scale
            direction matches nutrition science: lower sugar, salt, and saturated fat are better, while higher fibre and
            protein can be favourable.
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b text-[var(--text-muted)]" style={{ borderColor: 'var(--border-subtle)' }}>
                  <th className="py-2.5 pr-4 font-semibold">Nutrient (per 100 g solid)</th>
                  <th className="py-2.5 px-3 font-semibold text-emerald-700 dark:text-emerald-400">Low / Favourable</th>
                  <th className="py-2.5 px-3 font-semibold text-amber-700 dark:text-amber-400">Moderate / Source</th>
                  <th className="py-2.5 pl-3 font-semibold text-red-700 dark:text-red-400">High / Limit</th>
                </tr>
              </thead>
              <tbody className="divide-y font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                {[
                  ['Total Sugars', '≤ 5 g', '5.1 – 22.5 g', '> 22.5 g'],
                  ['Added Sugars (FSSAI)', '≤ 5 g', '5.1 – 15 g', '> 15 g'],
                  ['Total Fat', '≤ 3 g', '3.1 – 17.5 g', '> 17.5 g'],
                  ['Saturated Fat', '≤ 1.5 g', '1.6 – 5 g', '> 5 g'],
                  ['Salt (Sodium eq.)', '≤ 0.3 g (≤120 mg)', '0.31 – 1.5 g', '> 1.5 g (>600 mg)'],
                  ['Dietary Fibre ↑', '≥ 6 g (High)', '3 – 5.9 g (Source)', '< 3 g (Low)'],
                  ['Protein ↑', '≥ 10 g (Good)', '5 – 9.9 g (Moderate)', '< 5 g (Low)'],
                ].map(([name, low, mod, high]) => (
                  <tr key={name}>
                    <td className="py-2.5 pr-4 font-sans font-semibold text-[var(--text-primary)]">{name}</td>
                    <td className="py-2.5 px-3 text-[var(--text-secondary)]">{low}</td>
                    <td className="py-2.5 px-3 text-[var(--text-secondary)]">{mod}</td>
                    <td className="py-2.5 pl-3 text-[var(--text-secondary)]">{high}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-[var(--text-muted)]">
            Beverages use scaled per-100 ml reference bands (for example, low sugar ≤ 2.5 g/100 ml, high &gt; 11.25 g/100 ml).
          </p>
        </section>

        {/* E. Understanding Food Processing (NOVA) */}
        <section id="nova" className="scroll-mt-24 surface-card rounded-3xl p-6 sm:p-8">
          <div className="flex items-center gap-2.5">
            <Factory className="h-5 w-5 text-[var(--brand)]" />
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              E. Understanding Food Processing (NOVA)
            </h2>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            NOVA classifies food by the extent and purpose of industrial processing —{' '}
            <strong>completely separate from the A–D nutritional grade</strong>. For example, salted butter is NOVA 2
            (simple culinary ingredient) yet can still score C or D nutritionally because of saturated fat and salt.
          </p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { n: 1, title: 'Unprocessed / minimally processed', desc: 'Whole oats, fresh milk, plain pulses, spices, frozen vegetables.', color: 'var(--grade-a)' },
              { n: 2, title: 'Processed culinary ingredients', desc: 'Cooking oils, ghee, butter, sugar, salt, jaggery, honey.', color: 'var(--grade-b)' },
              { n: 3, title: 'Processed foods', desc: 'Simple combinations of Group 1 + 2, like salted nuts, simple cheeses, or plain canned vegetables.', color: 'var(--grade-c)' },
              { n: 4, title: 'Ultra-processed formulations', desc: 'Products with industrial additives like emulsifiers, flavour enhancers, dyes, or non-sugar sweeteners.', color: 'var(--grade-d)' },
            ].map((item) => (
              <div key={item.n} className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-subtle)' }}>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg font-display font-extrabold text-white text-sm" style={{ backgroundColor: item.color }}>
                  {item.n}
                </span>
                <h3 className="mt-3 font-display text-sm font-bold text-[var(--text-primary)]">NOVA {item.n}</h3>
                <p className="text-[11px] font-semibold text-[var(--text-secondary)]">{item.title}</p>
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* F, G, H in cohesive cards */}
        <div className="grid gap-5 md:grid-cols-3">
          <section id="alerts" className="scroll-mt-24 surface-card rounded-3xl p-6">
            <ShieldAlert className="h-6 w-6 text-red-500" />
            <h2 className="mt-3 font-display text-lg font-bold text-[var(--text-primary)]">F. Ingredient Alerts</h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              Nutrigrade clearly separates <strong>declared allergens</strong> (milk, gluten, peanuts, soy, tree nuts,
              egg, fish, shellfish, sulphites, etc.) from <strong>general ingredient observations</strong> (like palm
              oil, added sugars, or synthetic dyes). Alerts are informational only — always verify the physical pack if
              you have food allergies or medical conditions.
            </p>
          </section>

          <section id="confidence" className="scroll-mt-24 surface-card rounded-3xl p-6">
            <ShieldCheck className="h-6 w-6 text-[var(--brand)]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[var(--text-primary)]">G. Confidence Scores</h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              <strong>High (80–100%)</strong>: crisp photo, complete values, passes consistency checks.{' '}
              <strong>Moderate (55–79%)</strong>: minor missing fields or database record.{' '}
              <strong>Low (&lt;55%)</strong>: blurry, partial, or inconsistent extraction. Confidence reflects{' '}
              <em>reading reliability</em> — not the scientific validity of the scoring formula.
            </p>
          </section>

          <section id="claims" className="scroll-mt-24 surface-card rounded-3xl p-6">
            <Scale className="h-6 w-6 text-[var(--brand)]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[var(--text-primary)]">H. Marketing Claims</h2>
            <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              We compare prominent packaging claims (like “High Protein”, “No Added Sugar”, “Multigrain”) against actual
              label evidence. Nutrigrade never accuses brands of false advertising; it marks claims as{' '}
              <span className="inline-flex items-center gap-0.5 font-semibold"><CheckCircle2 className="h-3 w-3" /> Supported</span>,{' '}
              <strong>Qualified</strong>, <strong>Worth Checking</strong>, or{' '}
              <span className="inline-flex items-center gap-0.5 font-semibold"><HelpCircle className="h-3 w-3" /> Insufficient Data</span>.
            </p>
          </section>
        </div>

        {/* Bottom link */}
        <div className="text-center pt-4">
          <Link to="/scan" className="btn-brand inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold">
            Put It to the Test — Scan a Product
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
