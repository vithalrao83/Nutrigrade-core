import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Barcode,
  CheckCircle2,
  Eye,
  FileSearch,
  FlaskConical,
  Layers,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { GradeBadge } from '../components/GradeBadge';
import type { NutriGrade } from '../lib/scoring/types';

const GRADE_CARDS: Array<{ grade: NutriGrade; title: string; summary: string }> = [
  {
    grade: 'A',
    title: 'Better nutritional profile',
    summary: 'Lower in sugar, saturated fat, and sodium, often with meaningful fibre or whole-food ingredients.',
  },
  {
    grade: 'B',
    title: 'Generally good profile',
    summary: 'Balanced overall composition with moderate levels of nutrients to keep in check.',
  },
  {
    grade: 'C',
    title: 'Limit frequency or portion',
    summary: 'Contains notable amounts of energy, sugar, saturated fat, or salt — best enjoyed mindfully.',
  },
  {
    grade: 'D',
    title: 'Less favourable profile',
    summary: 'High in nutrients typically advised to limit. Reflects nutritional profile only — never food safety.',
  },
];

const WORKFLOW_STEPS = [
  {
    icon: ScanLine,
    step: '01',
    title: 'Photograph the label',
    desc: 'Capture the product front and one or more photos of ingredients and nutrition facts. No barcode required.',
  },
  {
    icon: FileSearch,
    step: '02',
    title: 'AI extracts facts, never guesses',
    desc: 'Multimodal vision extracts ingredients, allergens, claims, and exact per-100g/ml values, flagging anything unclear.',
  },
  {
    icon: FlaskConical,
    step: '03',
    title: 'Deterministic grading engine',
    desc: 'A transparent Nutri-Score 2023 + FSSAI/WHO rule engine calculates the grade — AI never picks the score by opinion.',
  },
  {
    icon: CheckCircle2,
    step: '04',
    title: 'Clear, two-level insights',
    desc: 'Start with a quick visual overview, then expand detailed ingredient decoding, NOVA processing, and claim checks.',
  },
];

export function HomePage() {
  return (
    <div className="overflow-x-clip">
      {/* Hero Section */}
      <section className="hero-grid relative border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center animate-fade-up">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--brand-soft)',
                borderColor: 'var(--brand-soft-border)',
                color: 'var(--brand-text)',
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Food Label Intelligence
            </span>

            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-5xl lg:text-6xl leading-[1.08]">
              Decode Your Food.{' '}
              <span className="relative inline-block" style={{ color: 'var(--brand)' }}>
                Own Your Choices.
                <span
                  className="absolute -bottom-1 left-0 right-0 h-2.5 -z-10 rounded-full opacity-25"
                  style={{ backgroundColor: 'var(--brand)' }}
                  aria-hidden="true"
                />
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              Turn dense, confusing packaged food labels into clear, scientifically grounded insights. Scan any food
              label to inspect ingredients, visual nutrition scales, NOVA processing level, allergen alerts, and
              marketing claims — built with Indian &amp; global packaged foods in mind.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/scan"
                className="btn-brand inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold sm:w-auto"
              >
                <ScanLine className="h-4 w-4" />
                Scan Food Label
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/about"
                className="btn-secondary inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold sm:w-auto"
              >
                Learn How It Works
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand)]" />
                Hybrid AI + rule-based scoring
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-[var(--brand)]" />
                No login required to scan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Barcode className="h-3.5 w-3.5 text-[var(--brand)]" />
                Barcode fallback included
              </span>
            </div>
          </div>

          {/* Clean Illustrative Format Preview Card */}
          <div className="mx-auto mt-14 max-w-4xl">
            <div className="surface-card-elevated rounded-3xl p-5 sm:p-7">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Example Report Format (Illustrative Preview)
                </span>
                <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-text)]">
                  Confidence: 92% · Label Readability
                </span>
              </div>

              <div className="grid gap-6 md:grid-cols-12 md:items-center">
                <div className="md:col-span-5 flex items-center gap-4">
                  <GradeBadge grade="B" size="xl" />
                  <div>
                    <div className="text-xs font-medium text-[var(--text-muted)]">Overall Grade</div>
                    <div className="font-display text-lg font-bold text-[var(--text-primary)]">
                      Generally good profile
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      Moderate natural sugars with good dietary fibre per 100 g.
                    </p>
                  </div>
                </div>

                <div className="md:col-span-7 space-y-3">
                  {[
                    { label: 'Total Sugars', val: '8.4 g', tag: 'Moderate', pct: 28, color: 'var(--grade-c)' },
                    { label: 'Saturated Fat', val: '1.2 g', tag: 'Low', pct: 12, color: 'var(--grade-a)' },
                    { label: 'Dietary Fibre', val: '6.8 g', tag: 'High', pct: 68, color: 'var(--grade-a)' },
                  ].map((row) => (
                    <div key={row.label} className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[var(--text-primary)]">{row.label}</span>
                        <span className="font-mono text-[var(--text-secondary)]">
                          {row.val} · <strong style={{ color: row.color }}>{row.tag}</strong>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full rounded-full bg-[var(--bg-card)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${row.pct}%`, backgroundColor: row.color }} />
                      </div>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[var(--text-secondary)]">
                      NOVA 3 · Processed food
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 font-medium text-amber-700 dark:text-amber-300">
                      <AlertTriangle className="h-3 w-3" />
                      Allergen: Wheat / Gluten
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
            Transparent Methodology
          </span>
          <h2 className="mt-2 font-display text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
            How Nutrigrade analyses packaged food
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            We separate visual reading from nutritional scoring so results remain accurate, explainable, and free from
            arbitrary AI opinions.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {WORKFLOW_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="surface-card rounded-2xl p-5 flex flex-col">
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">{item.step}</span>
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-[var(--text-primary)]">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-secondary)]">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Grade System Overview */}
      <section
        className="border-y py-16 sm:py-20"
        style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-text)]">
                Nutritional Grading
              </span>
              <h2 className="mt-2 font-display text-3xl font-bold text-[var(--text-primary)]">
                Four clear grades — plus honest uncertainty
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                When essential nutrition values are missing or unreadable, Nutrigrade displays{' '}
                <strong>Not Enough Information</strong> instead of inventing a score.
              </p>
            </div>
            <Link
              to="/about#grading"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-text)] hover:underline"
            >
              Read full grading rules
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {GRADE_CARDS.map((card) => (
              <div key={card.grade} className="surface-card rounded-2xl p-5">
                <GradeBadge grade={card.grade} size="lg" />
                <h3 className="mt-4 font-display text-base font-bold text-[var(--text-primary)]">{card.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{card.summary}</p>
              </div>
            ))}
          </div>

          <div className="surface-card mt-5 flex flex-col items-start gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <GradeBadge grade="INSUFFICIENT" size="md" showRing={false} />
              <div>
                <div className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Not Enough Information
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Shown whenever core nutrition facts (energy, sugar, saturated fat, or sodium) are unavailable — zero is never assumed.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-medium text-[var(--text-muted)]">
              Trust-first guarantee
            </span>
          </div>
        </div>
      </section>

      {/* Three-Layer Architecture Highlights */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="surface-card rounded-2xl p-6">
            <Layers className="h-6 w-6 text-[var(--brand)]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
              Works even when barcodes fail
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Many regional and newly launched Indian packaged foods aren’t listed in public barcode databases.
              AI-powered label reading works directly from your photos.
            </p>
          </div>
          <div className="surface-card rounded-2xl p-6">
            <ShieldCheck className="h-6 w-6 text-[var(--brand)]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
              Marketing Claims vs Label Reality
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Compare front-of-pack statements like “High Protein”, “Multigrain”, or “No Added Sugar” against the actual
              ingredient order and nutrition facts — neutrally and with evidence.
            </p>
          </div>
          <div className="surface-card rounded-2xl p-6">
            <FlaskConical className="h-6 w-6 text-[var(--brand)]" />
            <h3 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
              Processing kept separate from grade
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              NOVA processing level (1–4) is displayed alongside — never confused with — nutritional quality so you get
              a nuanced, scientifically accurate picture.
            </p>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6 lg:px-8">
        <div
          className="rounded-3xl border px-6 py-12 text-center sm:px-12"
          style={{
            background: 'linear-gradient(135deg, var(--brand-soft) 0%, var(--bg-card) 100%)',
            borderColor: 'var(--brand-soft-border)',
          }}
        >
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Ready to inspect what’s in your pantry?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-[var(--text-secondary)]">
            Snap the product front and label information, inspect your photos before confirming, and get a transparent
            report in seconds.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/scan"
              className="btn-brand inline-flex items-center gap-2 rounded-full px-7 py-3 text-sm font-semibold"
            >
              <ScanLine className="h-4 w-4" />
              Start Scanning Now
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
