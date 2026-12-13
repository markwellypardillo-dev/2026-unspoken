import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Minus, Plus, X } from 'lucide-react';
import { exportPageAsPngDataUrl, renderPolaroidPreviewDataUrl } from '../three/pageTextureManager';
import type { DiaryBook, DiaryPage } from '../types/diary';

interface ReaderViewModalProps {
  book: DiaryBook;
  spreadIndex: number;
  onChangeSpread: (nextIndex: number) => void;
  onClose: () => void;
}

const PageColumn: React.FC<{
  page: DiaryPage;
  side: 'left' | 'right';
  pageNumber: number;
  fontSizePx: number;
}> = ({ page, side, pageNumber, fontSizePx }) => {
  const handleDownloadPng = () => {
    const dataUrl = exportPageAsPngDataUrl(page, side, pageNumber);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `2026-unspoken-page-${String(pageNumber).padStart(2, '0')}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <article className="space-y-3">
      <div className="flex items-center justify-between gap-2 border-b border-black/10 dark:border-white/10 pb-2">
        <span className="font-mono-tabular text-xs font-medium tracking-wide uppercase text-[var(--ink-muted)] truncate">
          {page.date} · {page.mood}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadPng}
            aria-label={`Save page ${pageNumber} as image`}
            className="min-h-[32px] px-2 rounded-lg surface-subtle flex items-center gap-1 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
          <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
            p. {String(pageNumber).padStart(2, '0')}
          </span>
        </div>
      </div>

      {page.heading && (
        <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[var(--ink-primary)] leading-snug">
          {page.heading}
        </h3>
      )}

      <p
        className="whitespace-pre-line text-[var(--ink-primary)] leading-relaxed"
        style={{
          fontFamily: '"Lora", Georgia, serif',
          fontSize: `${fontSizePx}px`,
          lineHeight: 1.72,
        }}
      >
        {page.body || 'This page is currently blank.'}
      </p>

      {page.photos.length > 0 && (
        <div className="pt-2 flex flex-wrap gap-4">
          {page.photos.map((photo) => (
            <figure
              key={photo.id}
              className="bg-[#FAF7F2] p-2.5 pb-5 rounded-sm shadow-md max-w-[220px]"
            >
              <img
                src={renderPolaroidPreviewDataUrl(photo.dataUrl)}
                alt={photo.caption || 'Diary photograph'}
                className="w-full aspect-square object-cover bg-black/10"
              />
              {photo.caption && (
                <figcaption className="mt-2 text-center font-editorial italic text-xs text-[#2B2520]">
                  {photo.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      )}
    </article>
  );
};

export const ReaderViewModal: React.FC<ReaderViewModalProps> = ({
  book,
  spreadIndex,
  onChangeSpread,
  onClose,
}) => {
  const [fontSizePx, setFontSizePx] = useState(18);
  const totalSpreads = Math.max(1, book.spreads.length);
  const clamped = Math.max(0, Math.min(totalSpreads - 1, spreadIndex));
  const spread = book.spreads[clamped];

  if (!spread) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/55 glass-backdrop sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Clean text reader view"
      data-testid="reader-view-modal"
    >
      <div className="w-full sm:max-w-3xl max-h-[92dvh] surface-sheet rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden animate-glass-modal">
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        {/* Header with Typography Sizing Controls */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-black/10 dark:border-white/10">
          <div className="min-w-0">
            <h2 className="font-editorial text-base sm:text-lg font-medium text-[var(--ink-primary)] truncate">
              {book.title}
            </h2>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {book.penName} · {book.primaryMood} · Spread {clamped + 1} of {totalSpreads}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.max(15, s - 2))}
              aria-label="Decrease text size"
              className="min-w-[40px] min-h-[40px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)]"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-mono-tabular text-xs text-[var(--ink-muted)] w-9 text-center">
              {fontSizePx}px
            </span>
            <button
              type="button"
              onClick={() => setFontSizePx((s) => Math.min(26, s + 2))}
              aria-label="Increase text size"
              className="min-w-[40px] min-h-[40px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)]"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reader view"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] ml-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* High-Contrast Archival Scrollable Spread */}
        <div className="flex-1 overflow-y-auto editorial-scroll px-5 sm:px-8 py-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-10">
            <PageColumn
              page={spread.left}
              side="left"
              pageNumber={clamped * 2 + 1}
              fontSizePx={fontSizePx}
            />
            <div className="md:border-l md:border-black/10 md:dark:border-white/10 md:pl-10 pt-6 md:pt-0 border-t border-black/10 dark:border-white/10 md:border-t-0">
              <PageColumn
                page={spread.right}
                side="right"
                pageNumber={clamped * 2 + 2}
                fontSizePx={fontSizePx}
              />
            </div>
          </div>
        </div>

        {/* Sticky Spread Footer Navigation */}
        <div className="px-4 sm:px-6 py-3 pb-safe border-t border-black/10 dark:border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={clamped <= 0}
            onClick={() => onChangeSpread(clamped - 1)}
            className="min-h-[44px] px-3.5 rounded-xl surface-subtle flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--ink-primary)] disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Previous</span>
          </button>

          <span className="font-mono-tabular text-xs text-[var(--ink-muted)]">
            Spread {clamped + 1} / {totalSpreads}
          </span>

          <button
            type="button"
            disabled={clamped >= totalSpreads - 1}
            onClick={() => onChangeSpread(clamped + 1)}
            className="min-h-[44px] px-3.5 rounded-xl surface-subtle flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--ink-primary)] disabled:opacity-35"
          >
            <span>Next</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
