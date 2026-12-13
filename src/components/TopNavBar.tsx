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
    <header className="fixed top-0 inset-x-0 z-20 pointer-events-none px-2.5 sm:px-6 pt-safe">
      {/* Mobile (< sm): Single sleek unified bar that never clips even at 320px–360px */}
      <div className="sm:hidden mx-auto max-w-md pointer-events-auto surface-elevated rounded-2xl p-1 flex items-center justify-between gap-1 min-h-[48px]">
        {/* Brand Wordmark (compact, zero overflow) */}
        <button
          type="button"
          onClick={onSelectWall}
          aria-label="2026 Unspoken Home"
          className="min-h-[40px] px-2 rounded-xl flex items-center text-left transition-tactile active:scale-[0.97] shrink-0"
        >
          <span className="font-editorial text-[14px] font-medium tracking-tight text-[var(--ink-primary)] whitespace-nowrap">
            <span className="hidden min-[410px]:inline">2026 </span>Unspoken
          </span>
        </button>

        {/* Compact Segmented Mode Switcher */}
        <nav
          aria-label="Primary sections"
          className="surface-subtle rounded-xl p-0.5 flex items-center gap-0.5 min-h-[38px] shrink-0"
        >
          <button
            type="button"
            onClick={onSelectWall}
            data-testid="nav-wall-btn"
            aria-current={mode === 'wall' || mode === 'reading' ? 'page' : undefined}
            className={`min-h-[34px] px-2.5 rounded-[10px] text-[12px] font-medium flex items-center transition-tactile active:scale-[0.95] whitespace-nowrap ${
              mode === 'wall' || mode === 'reading'
                ? 'bg-white/95 dark:bg-[#352a22]/95 text-[var(--ink-primary)] shadow-xs ring-1 ring-black/6 dark:ring-white/12 animate-tab-pop'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            Wall
          </button>

          <button
            type="button"
            onClick={onSelectMine}
            data-testid="nav-mine-btn"
            aria-current={mode === 'mine' ? 'page' : undefined}
            className={`min-h-[34px] px-2.5 rounded-[10px] text-[12px] font-medium flex items-center transition-tactile active:scale-[0.95] whitespace-nowrap ${
              mode === 'mine'
                ? 'bg-white/95 dark:bg-[#352a22]/95 text-[var(--ink-primary)] shadow-xs ring-1 ring-black/6 dark:ring-white/12 animate-tab-pop'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <span className="min-[390px]:hidden">Diary</span>
            <span className="hidden min-[390px]:inline">My Diary</span>
          </button>
        </nav>

        {/* Primary Contextual Action (guaranteed inside viewport bounds) */}
        <button
          key={`mobile-cta-${mode}`}
          type="button"
          onClick={onPrimaryAction}
          data-testid="nav-primary-action"
          className="min-h-[40px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-[12px] font-semibold btn-accent-glass animate-tab-pop transition-tactile active:scale-[0.95] whitespace-nowrap shrink-0"
        >
          {mode === 'reading' ? (
            <>
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Wall</span>
            </>
          ) : mode === 'mine' ? (
            <>
              <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Edit</span>
            </>
          ) : (
            <>
              <PenLine className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Write</span>
            </>
          )}
        </button>
      </div>

      {/* Desktop (>= sm): Spacious 3-Zone Editorial Top Bar Contract */}
      <div className="hidden sm:flex mx-auto max-w-6xl items-center justify-between gap-6">
        {/* Zone 1: Editorial Wordmark */}
        <button
          type="button"
          onClick={onSelectWall}
          aria-label="2026 Unspoken Home"
          className="pointer-events-auto surface-elevated rounded-xl px-4 min-h-[44px] flex items-center gap-2 text-left transition-tactile active:scale-[0.97] shrink-0"
        >
          <span className="font-editorial text-base font-medium tracking-tight text-[var(--ink-primary)] whitespace-nowrap">
            2026 Unspoken
          </span>
        </button>

        {/* Zone 2: Primary Mode Switcher */}
        <nav
          aria-label="Primary sections"
          className="pointer-events-auto surface-elevated rounded-xl p-1 flex items-center gap-1 min-h-[44px]"
        >
          <button
            type="button"
            onClick={onSelectWall}
            data-testid="desktop-nav-wall-btn"
            aria-current={mode === 'wall' || mode === 'reading' ? 'page' : undefined}
            className={`min-h-[36px] px-3.5 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-tactile active:scale-[0.97] whitespace-nowrap ${
              mode === 'wall' || mode === 'reading'
                ? 'bg-white/95 dark:bg-[#352a22]/95 text-[var(--ink-primary)] shadow-xs ring-1 ring-black/6 dark:ring-white/12 animate-tab-pop'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Confession Wall</span>
          </button>

          <button
            type="button"
            onClick={onSelectMine}
            data-testid="desktop-nav-mine-btn"
            aria-current={mode === 'mine' ? 'page' : undefined}
            className={`min-h-[36px] px-3.5 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-tactile active:scale-[0.97] whitespace-nowrap ${
              mode === 'mine'
                ? 'bg-white/95 dark:bg-[#352a22]/95 text-[var(--ink-primary)] shadow-xs ring-1 ring-black/6 dark:ring-white/12 animate-tab-pop'
                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Feather className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>My 2026 Diary</span>
          </button>
        </nav>

        {/* Zone 3: Contextual Primary Action */}
        <button
          key={`desktop-cta-${mode}`}
          type="button"
          onClick={onPrimaryAction}
          data-testid="desktop-nav-primary-action"
          className="pointer-events-auto rounded-xl px-4 min-h-[44px] flex items-center justify-center gap-1.5 text-sm font-semibold btn-accent-glass animate-tab-pop transition-tactile active:scale-[0.97] whitespace-nowrap shrink-0"
        >
          {mode === 'reading' ? (
            <>
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Back to Wall</span>
            </>
          ) : mode === 'mine' ? (
            <>
              <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Edit Page</span>
            </>
          ) : (
            <>
              <PenLine className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Write Diary</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
