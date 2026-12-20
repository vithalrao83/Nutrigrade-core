import { useState } from 'react';
import { ChevronDown, Info } from 'lucide-react';
import type { NutrientIndicator, ScaleBand } from '../lib/scoring/types';

const TONE_BG: Record<ScaleBand['tone'], string> = {
  emerald: 'var(--grade-a)',
  lime: 'var(--grade-b)',
  amber: 'var(--grade-c)',
  red: 'var(--grade-d)',
};

const TONE_SOFT: Record<ScaleBand['tone'], string> = {
  emerald: 'var(--grade-a-bg)',
  lime: 'var(--grade-b-bg)',
  amber: 'var(--grade-c-bg)',
  red: 'var(--grade-d-bg)',
};

function levelChipStyle(indicator: NutrientIndicator): { bg: string; color: string } {
  if (indicator.level === 'unavailable') {
    return { bg: 'var(--grade-unknown-bg)', color: 'var(--grade-unknown-text)' };
  }
  if (indicator.direction === 'higher_is_better') {
    if (indicator.level === 'good') return { bg: 'var(--grade-a-bg)', color: 'var(--grade-a-text)' };
    if (indicator.level === 'moderate') return { bg: 'var(--grade-b-bg)', color: 'var(--grade-b-text)' };
    return { bg: 'var(--grade-c-bg)', color: 'var(--grade-c-text)' };
  }
  if (indicator.level === 'low') return { bg: 'var(--grade-a-bg)', color: 'var(--grade-a-text)' };
  if (indicator.level === 'moderate') return { bg: 'var(--grade-c-bg)', color: 'var(--grade-c-text)' };
  return { bg: 'var(--grade-d-bg)', color: 'var(--grade-d-text)' };
}

interface NutrientScaleProps {
  indicator: NutrientIndicator;
  defaultExpanded?: boolean;
}

export function NutrientScale({ indicator, defaultExpanded = false }: NutrientScaleProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const chip = levelChipStyle(indicator);

  return (
    <div
      className="rounded-2xl border p-4 transition-colors hover:border-[var(--border-strong)]"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-[15px] font-semibold text-[var(--text-primary)]">
              {indicator.label}
            </span>
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
              style={{ backgroundColor: chip.bg, color: chip.color }}
            >
              {indicator.levelLabel}
            </span>
            {indicator.isCalculatedFromSaltOrSodium && (
              <span className="rounded-full border border-[var(--border-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                Calculated
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{indicator.shortExplanation}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="text-right">
            <span className="font-mono text-base font-semibold text-[var(--text-primary)]">
              {indicator.value !== null ? `${indicator.value} ${indicator.unit}` : '—'}
            </span>
            <div className="text-[10px] text-[var(--text-muted)]">{indicator.perLabel}</div>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-label={`Toggle details for ${indicator.label}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {/* Horizontal visual scale with nutrient-specific bands & direction */}
      <div className="mt-3.5">
        <div className="relative h-2.5 w-full rounded-full flex overflow-hidden bg-[var(--bg-subtle)]">
          {indicator.bands.map((band) => {
            const widthPct = ((band.max - band.min) / indicator.maxScale) * 100;
            return (
              <div
                key={band.label}
                style={{
                  width: `${widthPct}%`,
                  backgroundColor: indicator.value === null ? 'var(--bg-subtle)' : TONE_SOFT[band.tone],
                  borderRight: '1px solid var(--bg-card)',
                }}
              />
            );
          })}
          {/* Colored solid overlay bar when value is present */}
          {indicator.value !== null && indicator.positionPercent !== null && (
            <div
              className="absolute inset-y-0 left-0 rounded-full opacity-85 transition-all duration-500"
              style={{
                width: `${indicator.positionPercent}%`,
                backgroundColor:
                  indicator.direction === 'higher_is_better'
                    ? indicator.level === 'good'
                      ? TONE_BG.emerald
                      : indicator.level === 'moderate'
                      ? TONE_BG.lime
                      : TONE_BG.amber
                    : indicator.level === 'low'
                    ? TONE_BG.emerald
                    : indicator.level === 'moderate'
                    ? TONE_BG.amber
                    : TONE_BG.red,
              }}
            />
          )}
        </div>

        {/* Indicator dot/marker positioned accurately along the scale */}
        {indicator.value !== null && indicator.positionPercent !== null && (
          <div className="relative -mt-[14px] h-4 w-full pointer-events-none">
            <div
              className="absolute top-0 h-4 w-4 -translate-x-1/2 rounded-full border-[2.5px] bg-[var(--bg-card)] shadow-md transition-all duration-500"
              style={{
                left: `${indicator.positionPercent}%`,
                borderColor:
                  indicator.direction === 'higher_is_better'
                    ? indicator.level === 'good'
                      ? TONE_BG.emerald
                      : indicator.level === 'moderate'
                      ? TONE_BG.lime
                      : TONE_BG.amber
                    : indicator.level === 'low'
                    ? TONE_BG.emerald
                    : indicator.level === 'moderate'
                    ? TONE_BG.amber
                    : TONE_BG.red,
              }}
            />
          </div>
        )}

        {/* Threshold tick labels */}
        <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-[var(--text-muted)]">
          <span>0 {indicator.unit}</span>
          <span className="font-sans text-[10px] text-[var(--text-muted)]">
            {indicator.direction === 'lower_is_better' ? 'Lower is generally better →' : '← Higher is generally better'}
          </span>
          <span>
            {indicator.maxScale}+ {indicator.unit}
          </span>
        </div>
      </div>

      {expanded && (
        <div
          className="mt-3 rounded-xl border p-3 text-xs leading-relaxed text-[var(--text-secondary)] animate-fade-up"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <p>{indicator.detailedExplanation}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <Info className="h-3 w-3" />
              Reference: {indicator.thresholdBasis}
            </span>
            {indicator.pointsImpact !== null && (
              <span>
                Grade engine impact:{' '}
                <strong className="font-mono text-[var(--text-primary)]">
                  {indicator.pointsImpact > 0 ? `+${indicator.pointsImpact} positive` : indicator.pointsImpact < 0 ? `${Math.abs(indicator.pointsImpact)} negative` : '0'} pts
                </strong>
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
