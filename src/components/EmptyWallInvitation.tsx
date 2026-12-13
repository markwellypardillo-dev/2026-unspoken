import React from 'react';
import { Compass, Feather, RotateCcw } from 'lucide-react';
import type { MoodTag } from '../types/diary';

interface EmptyWallInvitationProps {
  moodFilter: MoodTag | 'All';
  onStartDiary: () => void;
  onOpenTour: () => void;
  onResetMoodFilter: () => void;
}

export const EmptyWallInvitation: React.FC<EmptyWallInvitationProps> = ({
  moodFilter,
  onStartDiary,
  onOpenTour,
  onResetMoodFilter,
}) => {
  const isFiltered = moodFilter !== 'All';

  return (
    <div
      className="fixed inset-x-0 top-[74px] bottom-[94px] sm:top-[96px] sm:bottom-[104px] z-10 pointer-events-none flex items-center justify-center px-4"
      data-testid="empty-wall-invitation"
    >
      <section
        aria-label="Empty Confession Wall welcome"
        className="pointer-events-auto w-full max-w-[356px] sm:max-w-[436px] surface-float rounded-3xl px-6 py-6 sm:px-8 sm:py-8 text-center animate-glass-modal"
      >
        <p className="text-[12px] font-medium text-[var(--ink-muted)] mb-2.5">
          {isFiltered ? `Confession Wall · ${moodFilter}` : '2026 Confession Wall · Open Desk'}
        </p>

        <div
          className="w-10 h-px bg-[var(--accent-primary)]/45 mx-auto mb-3.5"
          aria-hidden="true"
        />

        <h1 className="font-editorial text-[24px] sm:text-[30px] font-medium leading-[1.18] tracking-tight text-[var(--ink-primary)] [text-wrap:balance] mb-3">
          {isFiltered
            ? `No ${moodFilter} diaries yet`
            : 'The 2026 desk is ready for its first book.'}
        </h1>

        <p className="text-[13.5px] sm:text-sm leading-relaxed text-[var(--ink-muted)] mb-6">
          {isFiltered
            ? `No public book under ${moodFilter} has been placed on the desk yet. Show all moods or start writing your own 2026 diary.`
            : 'A quiet 3D space for what you never said out loud. Keep your hardcover diary private on your device, or publish it here whenever you feel ready.'}
        </p>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onStartDiary}
            data-testid="empty-start-diary-btn"
            className="min-h-[48px] px-5 rounded-xl btn-accent-glass text-sm font-semibold flex items-center justify-center gap-2 transition-tactile active:scale-[0.97] whitespace-nowrap"
          >
            <Feather className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Start My 2026 Diary</span>
          </button>

          {isFiltered ? (
            <button
              type="button"
              onClick={onResetMoodFilter}
              data-testid="empty-reset-mood-btn"
              className="min-h-[48px] px-4 rounded-xl surface-subtle text-sm font-medium text-[var(--ink-primary)] flex items-center justify-center gap-2 transition-tactile active:scale-[0.98] whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 text-[var(--ink-muted)] shrink-0" aria-hidden="true" />
              <span>Show All Moods</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenTour}
              data-testid="empty-open-tour-btn"
              className="min-h-[48px] px-4 rounded-xl surface-subtle text-sm font-medium text-[var(--ink-primary)] flex items-center justify-center gap-2 transition-tactile active:scale-[0.98] whitespace-nowrap"
            >
              <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
              <span>Quick Tour</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
