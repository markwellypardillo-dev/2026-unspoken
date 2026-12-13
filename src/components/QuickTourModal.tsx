import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Compass, Feather, X } from 'lucide-react';
import {
  QUICK_TOUR_STEPS,
  getNextTourStep,
  getPrevTourStep,
  type TourVisualId,
} from '../utils/tourSteps';

interface QuickTourModalProps {
  onClose: () => void;
  onStartDiary: () => void;
}

const TourIllustration: React.FC<{ visual: TourVisualId }> = ({ visual }) => {
  switch (visual) {
    case 'sanctuary':
      return (
        <svg viewBox="0 0 280 112" className="w-full h-[96px] sm:h-[108px]" aria-hidden="true">
          {/* Warm archival desk horizon line */}
          <line x1="22" y1="92" x2="258" y2="92" stroke="var(--surface-border)" strokeWidth="1.5" />
          {/* Open hardcover silhouette */}
          <rect
            x="56"
            y="24"
            width="168"
            height="68"
            rx="6"
            fill="var(--surface-subtle)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          {/* Left & Right curved pages */}
          <path
            d="M64 28 C96 22, 126 24, 140 31 C154 24, 184 22, 216 28 L216 86 C184 80, 154 82, 140 89 C126 82, 96 80, 64 86 Z"
            fill="var(--surface-elevated)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.45"
            strokeWidth="1.3"
          />
          <line x1="140" y1="31" x2="140" y2="89" stroke="var(--ink-muted)" strokeOpacity="0.4" strokeWidth="1.2" />
          {/* Handwritten lines */}
          <line x1="78" y1="44" x2="124" y2="44" stroke="var(--ink-primary)" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="78" y1="54" x2="128" y2="54" stroke="var(--ink-muted)" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="78" y1="63" x2="118" y2="63" stroke="var(--ink-muted)" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="154" y1="44" x2="200" y2="44" stroke="var(--ink-primary)" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="154" y1="54" x2="196" y2="54" stroke="var(--ink-muted)" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
          {/* Draped silk bookmark with swallowtail notch */}
          <path
            d="M144 31 C146 56, 156 76, 166 102 L160 97 L154 103 C146 78, 140 58, 140 31 Z"
            fill="var(--accent-primary)"
          />
        </svg>
      );

    case 'book-physics':
      return (
        <svg viewBox="0 0 280 112" className="w-full h-[96px] sm:h-[108px]" aria-hidden="true">
          <line x1="22" y1="92" x2="258" y2="92" stroke="var(--surface-border)" strokeWidth="1.5" />
          {/* Base open pages */}
          <path
            d="M52 84 L140 88 L228 84 L228 40 L140 44 L52 40 Z"
            fill="var(--surface-subtle)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.3"
            strokeWidth="1.3"
          />
          {/* Airborne curved turning page leaf */}
          <path
            d="M140 88 C144 46, 166 16, 202 18 L206 62 C172 64, 150 72, 140 88 Z"
            fill="var(--surface-elevated)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.72"
            strokeWidth="1.5"
          />
          {/* Subtle motion arc */}
          <path
            d="M196 14 C166 6, 126 10, 102 24"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="1.6"
            strokeDasharray="3 4"
            strokeLinecap="round"
          />
          <path d="M107 18 L100 25 L109 27" fill="none" stroke="var(--accent-primary)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          {/* Silk bookmark ribbon resting at bottom */}
          <path
            d="M144 45 C146 68, 152 84, 158 104 L152 99 L146 104 C143 85, 140 68, 140 45 Z"
            fill="var(--accent-primary)"
            fillOpacity="0.9"
          />
        </svg>
      );

    case 'writing-polaroids':
      return (
        <svg viewBox="0 0 280 112" className="w-full h-[96px] sm:h-[108px]" aria-hidden="true">
          {/* Archival ruled sheet */}
          <rect
            x="48"
            y="18"
            width="116"
            height="78"
            rx="6"
            fill="var(--surface-elevated)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.38"
            strokeWidth="1.4"
          />
          <line x1="62" y1="36" x2="132" y2="36" stroke="var(--ink-primary)" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
          <line x1="62" y1="50" x2="148" y2="50" stroke="var(--ink-muted)" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="62" y1="62" x2="142" y2="62" stroke="var(--ink-muted)" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="62" y1="74" x2="126" y2="74" stroke="var(--ink-muted)" strokeOpacity="0.45" strokeWidth="1.3" strokeLinecap="round" />
          {/* Taped Polaroid frame */}
          <g transform="translate(154 22) rotate(5)">
            <rect
              x="0"
              y="0"
              width="66"
              height="74"
              rx="3"
              fill="var(--surface-elevated)"
              stroke="var(--ink-primary)"
              strokeOpacity="0.45"
              strokeWidth="1.4"
            />
            <rect x="7" y="8" width="52" height="44" rx="2" fill="var(--surface-subtle)" />
            {/* Simple sunlit window motif inside Polaroid */}
            <rect x="20" y="16" width="26" height="28" fill="var(--accent-primary)" fillOpacity="0.22" />
            <line x1="33" y1="16" x2="33" y2="44" stroke="var(--surface-elevated)" strokeWidth="2" />
            <line x1="20" y1="30" x2="46" y2="30" stroke="var(--surface-elevated)" strokeWidth="2" />
            {/* Masking tape strip */}
            <rect x="20" y="-5" width="26" height="10" rx="1.5" fill="var(--accent-primary)" fillOpacity="0.45" />
          </g>
        </svg>
      );

    case 'cover-music':
      return (
        <svg viewBox="0 0 280 112" className="w-full h-[96px] sm:h-[108px]" aria-hidden="true">
          {/* Closed leather hardcover */}
          <rect
            x="64"
            y="18"
            width="86"
            height="76"
            rx="6"
            fill="var(--surface-subtle)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <line x1="76" y1="18" x2="76" y2="94" stroke="var(--ink-primary)" strokeOpacity="0.25" strokeWidth="1.4" />
          {/* Foil inner border */}
          <rect
            x="84"
            y="28"
            width="56"
            height="56"
            rx="2"
            fill="none"
            stroke="var(--accent-primary)"
            strokeOpacity="0.7"
            strokeWidth="1.2"
          />
          <line x1="96" y1="48" x2="128" y2="48" stroke="var(--ink-primary)" strokeOpacity="0.65" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="102" y1="58" x2="122" y2="58" stroke="var(--ink-muted)" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
          {/* Soft sound waves & musical note beside the book */}
          <path
            d="M178 72 L178 34 L210 28 L210 66"
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="171" cy="74" r="7" fill="var(--accent-primary)" />
          <circle cx="203" cy="68" r="7" fill="var(--accent-primary)" />
          <path d="M222 40 C228 46, 228 56, 222 62" fill="none" stroke="var(--ink-muted)" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M231 33 C240 43, 240 59, 231 69" fill="none" stroke="var(--ink-muted)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'privacy-wall':
      return (
        <svg viewBox="0 0 280 112" className="w-full h-[96px] sm:h-[108px]" aria-hidden="true">
          {/* Private side: single locked diary */}
          <rect
            x="44"
            y="24"
            width="64"
            height="68"
            rx="6"
            fill="var(--surface-elevated)"
            stroke="var(--ink-primary)"
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <rect x="67" y="54" width="18" height="14" rx="3" fill="var(--accent-primary)" />
          <path d="M71 54 V49 C71 45, 81 45, 81 49 V54" fill="none" stroke="var(--accent-primary)" strokeWidth="2" strokeLinecap="round" />
          {/* Arrow representing explicit user choice */}
          <line x1="122" y1="58" x2="154" y2="58" stroke="var(--ink-muted)" strokeWidth="1.6" strokeDasharray="3 3" strokeLinecap="round" />
          <path d="M148 52 L155 58 L148 64" fill="none" stroke="var(--ink-muted)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          {/* Public side: neat 3x2 6-book Confession Wall grid */}
          {[0, 1, 2].map((col) =>
            [0, 1].map((row) => (
              <rect
                key={`${col}-${row}`}
                x={168 + col * 24}
                y={26 + row * 34}
                width="18"
                height="26"
                rx="3"
                fill={col === 1 && row === 0 ? 'var(--accent-primary)' : 'var(--surface-subtle)'}
                fillOpacity={col === 1 && row === 0 ? 0.85 : 1}
                stroke="var(--ink-primary)"
                strokeOpacity="0.35"
                strokeWidth="1.2"
              />
            ))
          )}
        </svg>
      );

    case 'atmosphere':
      return (
        <svg viewBox="0 0 280 112" className="w-full h-[96px] sm:h-[108px]" aria-hidden="true">
          {/* Split day/evening study desk emblem */}
          <line x1="140" y1="20" x2="140" y2="92" stroke="var(--surface-border)" strokeWidth="1.4" />
          {/* Sunlit oak side */}
          <circle cx="88" cy="54" r="16" fill="var(--accent-primary)" fillOpacity="0.22" stroke="var(--accent-primary)" strokeWidth="1.8" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={88 + Math.cos(rad) * 21}
                y1={54 + Math.sin(rad) * 21}
                x2={88 + Math.cos(rad) * 26}
                y2={54 + Math.sin(rad) * 26}
                stroke="var(--accent-primary)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            );
          })}
          {/* Evening lamp / crescent side */}
          <path
            d="M198 38 C186 38, 178 48, 178 59 C178 70, 187 78, 198 78 C204 78, 209 75, 212 71 C203 72, 195 65, 195 55 C195 47, 199 41, 205 39 C203 38, 200 38, 198 38 Z"
            fill="var(--ink-primary)"
            fillOpacity="0.72"
          />
          <circle cx="215" cy="42" r="2" fill="var(--accent-primary)" />
          <circle cx="222" cy="52" r="1.4" fill="var(--ink-muted)" />
        </svg>
      );
  }
};

export const QuickTourModal: React.FC<QuickTourModalProps> = ({ onClose, onStartDiary }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const totalSteps = QUICK_TOUR_STEPS.length;
  const step = QUICK_TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === totalSteps - 1;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setStepIndex((i) => getNextTourStep(i, totalSteps));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setStepIndex((i) => getPrevTourStep(i, totalSteps));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, totalSteps]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/52 glass-backdrop sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-tour-title"
      data-testid="quick-tour-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90dvh] surface-sheet rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden animate-glass-modal"
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          if (!touchStartRef.current) return;
          const touch = e.changedTouches[0];
          if (!touch) return;
          const dx = touch.clientX - touchStartRef.current.x;
          const dy = touch.clientY - touchStartRef.current.y;
          touchStartRef.current = null;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            if (dx < 0) {
              setStepIndex((i) => getNextTourStep(i, totalSteps));
            } else {
              setStepIndex((i) => getPrevTourStep(i, totalSteps));
            }
          }
        }}
      >
        {/* Mobile bottom-sheet grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[var(--ink-muted)]/30" />
        </div>

        {/* Sheet Header */}
        <div className="px-5 sm:px-7 pt-2 sm:pt-5 pb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
            <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
            <span className="font-medium text-[var(--ink-primary)]">Quick Tour</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular" data-testid="tour-step-counter">
              {step.chapter} / {String(totalSteps).padStart(2, '0')}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            data-testid="tour-close-btn"
            aria-label="Close quick tour"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Chapter Progress Bar */}
        <div className="px-5 sm:px-7 pb-4" role="tablist" aria-label="Tour chapters">
          <div className="grid grid-cols-6 gap-1.5">
            {QUICK_TOUR_STEPS.map((s, idx) => {
              const active = idx === stepIndex;
              const visited = idx <= stepIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Chapter ${s.chapter}: ${s.title}`}
                  onClick={() => setStepIndex(idx)}
                  className="py-2 -my-1.5 flex items-center group"
                >
                  <span
                    className={`w-full h-1 rounded-full transition-tactile ${
                      active
                        ? 'bg-[var(--accent-primary)]'
                        : visited
                        ? 'bg-[var(--accent-primary)]/45'
                        : 'bg-[var(--ink-muted)]/20 group-hover:bg-[var(--ink-muted)]/40'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Editorial Body */}
        <div className="px-5 sm:px-7 pb-5 overflow-y-auto editorial-scroll flex-1">
          {/* Domain-Native Vector Vignette */}
          <div className="rounded-2xl surface-subtle px-4 py-3 mb-5">
            <TourIllustration visual={step.visual} />
          </div>

          <h2
            id="quick-tour-title"
            className="font-editorial text-xl sm:text-2xl font-medium leading-snug text-[var(--ink-primary)] [text-wrap:balance] mb-2.5"
          >
            {step.title}
          </h2>

          <p className="text-[14px] sm:text-[15px] leading-relaxed text-[var(--ink-muted)] mb-5">
            {step.summary}
          </p>

          {/* Clean Hairline Highlights (No nested cards or thick left borders) */}
          <ul className="border-t border-[var(--surface-border)] divide-y divide-[var(--surface-border)]">
            {step.highlights.map((item, idx) => (
              <li
                key={idx}
                className="py-3 flex items-start gap-3 text-[13px] sm:text-sm leading-snug text-[var(--ink-primary)]"
              >
                <span className="font-mono-tabular text-xs text-[var(--accent-primary)] pt-0.5 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Sticky Thumb-Zone Action Footer */}
        <div className="px-5 sm:px-7 pt-3 pb-safe border-t border-[var(--surface-border)] flex items-center justify-between gap-2.5">
          {isFirst ? (
            <button
              type="button"
              onClick={onClose}
              data-testid="tour-skip-btn"
              className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile whitespace-nowrap"
            >
              Skip
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => getPrevTourStep(i, totalSteps))}
              data-testid="tour-prev-btn"
              className="min-h-[48px] px-4 rounded-xl surface-subtle text-sm font-medium text-[var(--ink-primary)] flex items-center gap-1.5 transition-tactile active:scale-[0.98] whitespace-nowrap"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}

          {isLast ? (
            <div className="flex items-center gap-2 flex-1 justify-end">
              <button
                type="button"
                onClick={onClose}
                data-testid="tour-done-desk-btn"
                className="min-h-[48px] px-3.5 rounded-xl surface-subtle text-sm font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.98] whitespace-nowrap"
              >
                Desk
              </button>
              <button
                type="button"
                onClick={onStartDiary}
                data-testid="tour-start-diary-btn"
                className="min-h-[48px] flex-1 sm:flex-initial px-5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] text-sm font-medium flex items-center justify-center gap-2 shadow-[var(--shadow-soft)] transition-tactile active:scale-[0.98] whitespace-nowrap"
              >
                <Feather className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Start My Diary</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setStepIndex((i) => getNextTourStep(i, totalSteps))}
              data-testid="tour-next-btn"
              className="min-h-[48px] flex-1 sm:flex-initial sm:min-w-[148px] px-5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] text-sm font-medium flex items-center justify-center gap-2 shadow-[var(--shadow-soft)] transition-tactile active:scale-[0.98] whitespace-nowrap"
            >
              <span>Next</span>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
