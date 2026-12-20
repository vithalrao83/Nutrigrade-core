import { BarChart3, CheckCircle2, FileSearch, Loader2, ShieldCheck, Sparkles, Tag } from 'lucide-react';

const STAGES = [
  { label: 'Identifying your product & checking packaging', icon: Tag },
  { label: 'Reading ingredients & allergen declarations', icon: FileSearch },
  { label: 'Analyzing nutritional information & units', icon: BarChart3 },
  { label: 'Applying deterministic Nutri-Score & FSSAI rules', icon: ShieldCheck },
  { label: 'Preparing your explainable results', icon: Sparkles },
];

interface AnalysisLoaderProps {
  currentStage: number; // real stage index 0..4
  mode: 'label' | 'barcode';
  elapsedSeconds: number;
}

export function AnalysisLoader({ currentStage, mode, elapsedSeconds }: AnalysisLoaderProps) {
  return (
    <div className="surface-card-elevated mx-auto max-w-xl rounded-3xl p-6 sm:p-8 animate-fade-up">
      <div className="flex items-center gap-4">
        <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)]">
          <span className="absolute inset-0 rounded-2xl border-2 border-[var(--brand)] animate-pulse-ring" />
          <Loader2 className="h-7 w-7 animate-spin text-[var(--brand)]" />
        </div>
        <div>
          <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
            {mode === 'label' ? 'Analysing your food label' : 'Retrieving product record'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {elapsedSeconds >= 8
              ? 'Still carefully reading the label details — high-resolution photos can take a little longer.'
              : 'Extracting verifiable data before running the deterministic scoring engine.'}
          </p>
        </div>
      </div>

      {/* Stage list driven by actual completed stage index (no fake percentages!) */}
      <ol className="mt-7 space-y-3" aria-live="polite">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const isDone = idx < currentStage;
          const isActive = idx === currentStage;
          return (
            <li
              key={stage.label}
              className={`flex items-center gap-3.5 rounded-2xl border px-4 py-3 text-sm transition-all ${
                isActive
                  ? 'border-[var(--brand-soft-border)] bg-[var(--brand-soft)] font-medium text-[var(--text-primary)]'
                  : isDone
                  ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  : 'border-transparent text-[var(--text-muted)] opacity-60'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--bg-card)] shadow-xs">
                {isDone ? (
                  <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" />
                ) : isActive ? (
                  <Icon className="h-4 w-4 text-[var(--brand)] animate-pulse" />
                ) : (
                  <Icon className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                )}
              </span>
              <span className="flex-1">{stage.label}</span>
              {isDone && <span className="text-[11px] font-semibold text-[var(--brand-text)]">Done</span>}
              {isActive && <span className="text-[11px] font-medium text-[var(--brand-text)]">In progress…</span>}
            </li>
          );
        })}
      </ol>

      <div className="mt-6 flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>Elapsed: {elapsedSeconds}s</span>
        <span>Stage {Math.min(currentStage + 1, STAGES.length)} of {STAGES.length}</span>
      </div>
    </div>
  );
}
