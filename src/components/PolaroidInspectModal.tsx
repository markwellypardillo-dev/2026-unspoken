import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { renderPolaroidPreviewDataUrl } from '../three/pageTextureManager';
import type { PolaroidPhoto } from '../types/diary';

interface PolaroidInspectModalProps {
  photos: { photo: PolaroidPhoto; pageLabel: string }[];
  onClose: () => void;
}

export const PolaroidInspectModal: React.FC<PolaroidInspectModalProps> = ({ photos, onClose }) => {
  const [index, setIndex] = useState(0);
  const current = photos[Math.min(index, photos.length - 1)];
  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/55 glass-backdrop sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Inspect taped Polaroid"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md surface-sheet rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col animate-glass-modal"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-b border-black/8 dark:border-white/8">
          <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
            {current.pageLabel}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo viewer"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center">
          <div className="bg-[#FAF7F2] p-3 pb-7 rounded-sm shadow-lg w-full max-w-[300px]">
            <img
              src={renderPolaroidPreviewDataUrl(current.photo.dataUrl)}
              alt={current.photo.caption || 'Diary Polaroid'}
              className="w-full aspect-square object-cover bg-black/10"
            />
            {current.photo.caption && (
              <p className="mt-3 text-center font-editorial italic text-sm text-[#3F3832]">
                {current.photo.caption}
              </p>
            )}
          </div>

          {photos.length > 1 && (
            <div className="mt-4 pb-safe flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
                aria-label="Previous photo"
                className="min-w-[44px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
                {index + 1} / {photos.length}
              </span>
              <button
                type="button"
                onClick={() => setIndex((i) => (i + 1) % photos.length)}
                aria-label="Next photo"
                className="min-w-[44px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
