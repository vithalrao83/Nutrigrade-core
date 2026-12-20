import type { NutriGrade } from '../lib/scoring/types';

interface GradeScaleProps {
  grade: NutriGrade;
  positionPercent?: number | null;
}

const SEGMENTS: Array<{ grade: Exclude<NutriGrade, 'INSUFFICIENT'>; caption: string; color: string; bg: string }> = [
  { grade: 'A', caption: 'Better', color: 'var(--grade-a)', bg: 'var(--grade-a-bg)' },
  { grade: 'B', caption: 'Good', color: 'var(--grade-b)', bg: 'var(--grade-b-bg)' },
  { grade: 'C', caption: 'Moderate', color: 'var(--grade-c)', bg: 'var(--grade-c-bg)' },
  { grade: 'D', caption: 'Limit', color: 'var(--grade-d)', bg: 'var(--grade-d-bg)' },
];

export function GradeScale({ grade, positionPercent }: GradeScaleProps) {
  return (
    <div className="w-full" aria-label="Overall nutritional grade scale from A to D">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-[var(--text-muted)]">
        <span>Better nutritional profile</span>
        <span>Less favourable profile</span>
      </div>

      <div className="relative grid grid-cols-4 gap-1.5">
        {SEGMENTS.map((seg) => {
          const isActive = grade === seg.grade;
          return (
            <div key={seg.grade} className="flex flex-col items-center gap-1">
              <div
                className={`relative flex h-9 w-full items-center justify-center rounded-xl font-display font-bold transition-all ${
                  isActive ? 'scale-[1.03] text-white shadow-md ring-2 ring-offset-2 ring-offset-[var(--bg-card)]' : 'opacity-45'
                }`}
                style={{
                  backgroundColor: isActive ? seg.color : seg.bg,
                  color: isActive ? '#ffffff' : seg.color,
                  boxShadow: isActive ? `0 8px 18px -8px ${seg.color}` : undefined,
                  // @ts-expect-error CSS custom prop for ring color
                  '--tw-ring-color': seg.color,
                }}
              >
                <span className={isActive ? 'text-lg' : 'text-sm'}>{seg.grade}</span>
              </div>
              <span
                className={`text-[11px] ${
                  isActive ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {seg.caption}
              </span>
            </div>
          );
        })}
      </div>

      {grade === 'INSUFFICIENT' ? (
        <p className="mt-2 text-center text-xs text-[var(--text-muted)]">
          Position withheld — add missing required nutrients to calculate the A–D grade.
        </p>
      ) : (
        positionPercent !== null &&
        positionPercent !== undefined && (
          <div className="mt-2.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
            <span className="shrink-0">Scale position</span>
            <div className="relative h-1.5 flex-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(4, Math.min(96, positionPercent))}%`,
                  background: 'linear-gradient(90deg, var(--grade-a), var(--grade-b), var(--grade-c), var(--grade-d))',
                }}
              />
            </div>
          </div>
        )
      )}
    </div>
  );
}
