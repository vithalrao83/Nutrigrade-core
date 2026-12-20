import { HelpCircle } from 'lucide-react';
import { GRADE_META } from '../lib/scoring/engine';
import type { NutriGrade } from '../lib/scoring/types';

interface GradeBadgeProps {
  grade: NutriGrade;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showRing?: boolean;
}

export function GradeBadge({ grade, size = 'md', showRing = true }: GradeBadgeProps) {
  const meta = GRADE_META[grade];
  const dims =
    size === 'sm'
      ? 'h-8 w-8 text-sm'
      : size === 'md'
      ? 'h-11 w-11 text-lg'
      : size === 'lg'
      ? 'h-14 w-14 text-2xl'
      : 'h-20 w-20 text-4xl';

  const isInsufficient = grade === 'INSUFFICIENT';

  return (
    <span
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full font-display font-extrabold text-white shadow-sm`}
      style={{
        backgroundColor: meta.colorVar,
        boxShadow: showRing ? `0 0 0 5px ${meta.bgVar}` : undefined,
      }}
      title={meta.label}
      aria-label={`Grade ${isInsufficient ? 'Not Enough Information' : grade}: ${meta.label}`}
    >
      {isInsufficient ? <HelpCircle className={size === 'xl' ? 'h-9 w-9' : size === 'lg' ? 'h-6 w-6' : 'h-4 w-4'} /> : grade}
    </span>
  );
}
