import React from 'react';
import { ArrowLeft, BookOpen, Feather, PenLine } from 'lucide-react';
import type { AppMode } from '../types/diary';

interface TopNavBarProps {
  mode: AppMode;
  onSelectWall: () => void;
  onSelectMine: () => void;
  onPrimaryAction: () => void;
}

export const TopNavBar: React.FC<TopNavBarProps> = ({
  mode,
  onSelectWall,
  onSelectMine,
  onPrimaryAction,
}) => {
  return (
    <header className="fixed top-0 inset-x-0 z-20 pointer-events-none px-3 sm:px-6 pt-safe">
      <div className="mx-auto max-w-6xl flex items-center justify-between gap-2 sm:gap-4">
        {/* Zone 1: Editorial Wordmark */}
        <button
          type="button"
          onClick={onSelectWall}
          aria-label="2026 Unspoken Home"
          className="pointer-events-auto surface-elevated rounded-xl px-3 sm:px-4 min-h-[44px] flex items-center gap-2 text-left transition-tactile active:scale-[0.98] shrink-0"
        >
          <span className="font-editorial text-sm sm:text-base font-medium tracking-tight text-[var(--ink-primary)] whitespace-nowrap">
            2026 Unspoken
          </span>
        </button>

        {/* Zone 2: Primary Mode Switcher (Compact on Mobile, Full Label on Desktop) */}
        <nav
          aria-label="Primary sections"
          className="pointer-events-auto surface-elevated rounded-xl p-1 flex items-center gap-0.5 sm:gap-1 min-h-[44px]"
        >
          <button
            type="button"
            onClick={onSelectWall}
            data-testid="nav-wall-btn"
            aria-current={mode === 'wall' || mode === 'reading' ? 'page' : undefined}
            className={`min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-tactile whitespace-nowrap ${
              mode === 'wall' || mode === 'reading'
                ? 'surface-subtle text-[var(--ink-primary)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0 hidden sm:block" aria-hidden="true" />
            <span className="sm:hidden">Wall</span>
            <span className="hidden sm:inline">Confession Wall</span>
          </button>

          <button
            type="button"
            onClick={onSelectMine}
            data-testid="nav-mine-btn"
            aria-current={mode === 'mine' ? 'page' : undefined}
            className={`min-h-[36px] px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-tactile whitespace-nowrap ${
              mode === 'mine'
                ? 'surface-subtle text-[var(--ink-primary)]'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Feather className="w-3.5 h-3.5 shrink-0 hidden sm:block" aria-hidden="true" />
            <span className="sm:hidden">My Diary</span>
            <span className="hidden sm:inline">My 2026 Diary</span>
          </button>
        </nav>

        {/* Zone 3: Contextual Primary Action */}
        <button
          type="button"
          onClick={onPrimaryAction}
          data-testid="nav-primary-action"
          className="pointer-events-auto rounded-xl px-3 sm:px-4 min-h-[44px] flex items-center justify-center gap-1.5 text-xs sm:text-sm font-medium bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] shadow-[var(--shadow-soft)] transition-tactile active:scale-[0.98] whitespace-nowrap shrink-0"
        >
          {mode === 'reading' ? (
            <>
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Wall</span>
              <span className="hidden sm:inline">Back to Wall</span>
            </>
          ) : mode === 'mine' ? (
            <>
              <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Edit Page</span>
            </>
          ) : (
            <>
              <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">Write</span>
              <span className="hidden sm:inline">Write Diary</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
