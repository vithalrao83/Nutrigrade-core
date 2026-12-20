import { AlertTriangle, CheckCircle2, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import type { ClientImageCheck } from '../lib/imageQuality';

export interface CapturedImageItem {
  id: string;
  category: 'product' | 'label';
  dataUrl: string;
  fileName: string;
  confirmed: boolean;
  quality: ClientImageCheck;
}

interface ImageReviewModalProps {
  item: CapturedImageItem | null;
  allItems: CapturedImageItem[];
  onSelectItem: (item: CapturedImageItem) => void;
  onConfirm: (id: string) => void;
  onRetake: (item: CapturedImageItem) => void;
  onReplaceFile: (item: CapturedImageItem) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function ImageReviewModal({
  item,
  allItems,
  onSelectItem,
  onConfirm,
  onRetake,
  onReplaceFile,
  onDelete,
  onClose,
}: ImageReviewModalProps) {
  if (!item) return null;

  const isQualityPoor = item.quality.status === 'poor';
  const isQualityCaution = item.quality.status === 'caution';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Inspect captured image"
    >
      <div className="surface-card-elevated flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl animate-fade-up">
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-text)]">
              {item.category === 'product' ? 'Product View' : 'Label Information'}
            </span>
            <span className="truncate text-sm font-medium text-[var(--text-primary)]">{item.fileName}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Large preview canvas */}
        <div className="relative flex min-h-[240px] flex-1 items-center justify-center overflow-auto bg-neutral-950/95 p-3 sm:p-5">
          <img
            src={item.dataUrl}
            alt={`${item.category === 'product' ? 'Product view' : 'Label information'} preview`}
            className="max-h-[52vh] w-auto rounded-xl object-contain shadow-2xl"
          />
        </div>

        {/* Quality feedback banner */}
        <div className="px-5 pt-4">
          <div
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-xs ${
              isQualityPoor
                ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200'
                : isQualityCaution
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
            }`}
          >
            {isQualityPoor || isQualityCaution ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div className="flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">
                  {isQualityPoor
                    ? 'Image clarity may be too low'
                    : isQualityCaution
                    ? 'Double-check text readability'
                    : 'Looks sharp and well-lit'}
                </span>
                <span className="font-mono text-[11px] opacity-80">
                  Quality score: {item.quality.qualityScore}/100 · {item.quality.width}×{item.quality.height}
                </span>
              </div>
              {item.quality.issues.length > 0 && (
                <ul className="mt-1 list-disc pl-4 space-y-0.5">
                  {item.quality.issues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
              )}
              <p className="mt-1 opacity-90">{item.quality.guidance}</p>
            </div>
          </div>
        </div>

        {/* Thumbnail switcher so BOTH categories remain visible while reviewing/retaking */}
        {allItems.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto px-5 pt-3">
            <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">All photos:</span>
            {allItems.map((thumb) => {
              const active = thumb.id === item.id;
              return (
                <button
                  key={thumb.id}
                  type="button"
                  onClick={() => onSelectItem(thumb)}
                  className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                    active ? 'border-[var(--brand)] ring-2 ring-[var(--brand-soft)]' : 'border-[var(--border-subtle)] opacity-70 hover:opacity-100'
                  }`}
                  title={`Switch to ${thumb.category === 'product' ? 'Product View' : 'Label Information'}`}
                >
                  <img src={thumb.dataUrl} alt="" className="h-full w-full object-cover" />
                  <span className="absolute bottom-0 inset-x-0 bg-black/65 text-[9px] font-semibold text-white text-center leading-tight py-0.5">
                    {thumb.category === 'product' ? 'Front' : 'Label'}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Action Bar */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onRetake(item)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retake Photo
            </button>
            <button
              type="button"
              onClick={() => onReplaceFile(item)}
              className="btn-secondary inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
            >
              <Upload className="h-3.5 w-3.5" />
              Replace from Gallery
            </button>
            <button
              type="button"
              onClick={() => onDelete(item.id)}
              aria-label="Remove image"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onConfirm(item.id)}
            className="btn-brand inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-sm font-semibold"
          >
            <CheckCircle2 className="h-4 w-4" />
            {item.confirmed ? 'Done' : 'Confirm & Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
