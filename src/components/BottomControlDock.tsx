import React, { useEffect } from 'react';
import {
  BookOpenText,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Download,
  Globe,
  Heart,
  Image,
  Lock,
  Moon,
  Music,
  Palette,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MOOD_TAGS, type AppMode, type DiaryBook, type MobilePageFocus, type MoodTag } from '../types/diary';

interface BottomControlDockProps {
  mode: AppMode;
  isPortrait: boolean;
  mobilePageFocus: MobilePageFocus;
  onChangeMobilePageFocus: (focus: MobilePageFocus) => void;
  mobileToolsOpen: boolean;
  onChangeMobileToolsOpen: (open: boolean) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  moodFilter: MoodTag | 'All';
  onChangeMoodFilter: (mood: MoodTag | 'All') => void;
  wallBooks: DiaryBook[];
  wallPageIndex: number;
  wallTotalPages: number;
  wallTotalCount: number;
  onPrevWallPage: () => void;
  onNextWallPage: () => void;
  hoveredBook: DiaryBook | null;
  onSelectWallBook: (book: DiaryBook) => void;
  activeBook: DiaryBook;
  spreadIndex: number;
  onStepPrev: () => void;
  onStepNext: () => void;
  onOpenPageEditor: () => void;
  onOpenReaderView: () => void;
  onOpenMusicModal: () => void;
  hasActiveMusicOrAmbient: boolean;
  resonanceCount: number;
  hasResonated: boolean;
  onToggleResonance: () => void;
  onExportCurrentPagePng: () => void;
  onInspectPolaroids: () => void;
  onOpenCoverEditor: () => void;
  onAddSpread: () => void;
  onDeleteSpread: () => void;
  onRequestVisibilityToggle: () => void;
  onOpenTour: () => void;
}

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  mode,
  isPortrait,
  mobilePageFocus,
  onChangeMobilePageFocus,
  mobileToolsOpen,
  onChangeMobileToolsOpen,
  collapsed,
  onToggleCollapse,
  isDark,
  onToggleTheme,
  isMuted,
  onToggleMute,
  moodFilter,
  onChangeMoodFilter,
  wallBooks,
  wallPageIndex,
  wallTotalPages,
  wallTotalCount,
  onPrevWallPage,
  onNextWallPage,
  hoveredBook,
  onSelectWallBook,
  activeBook,
  spreadIndex,
  onStepPrev,
  onStepNext,
  onOpenReaderView,
  onOpenMusicModal,
  hasActiveMusicOrAmbient,
  resonanceCount,
  hasResonated,
  onToggleResonance,
  onExportCurrentPagePng,
  onInspectPolaroids,
  onOpenCoverEditor,
  onAddSpread,
  onDeleteSpread,
  onRequestVisibilityToggle,
  onOpenTour,
}) => {
  // Close mobile action sheet cleanly on Escape
  useEffect(() => {
    if (!mobileToolsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChangeMobileToolsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileToolsOpen, onChangeMobileToolsOpen]);

  const totalSpreads = Math.max(1, activeBook.spreads.length);
  const currentSpread = activeBook.spreads[Math.min(activeBook.spreads.length - 1, spreadIndex)];
  const photoCount =
    (currentSpread?.left.photos.length ?? 0) + (currentSpread?.right.photos.length ?? 0);

  const canStepPrev =
    isPortrait && mobilePageFocus === 'right' ? true : spreadIndex > 0;
  const canStepNext =
    isPortrait && mobilePageFocus === 'left' ? true : spreadIndex < totalSpreads - 1;

  const leftPageNum = String(spreadIndex * 2 + 1).padStart(2, '0');
  const rightPageNum = String(spreadIndex * 2 + 2).padStart(2, '0');

  if (collapsed) {
    return (
      <div className="fixed bottom-0 inset-x-0 z-20 pointer-events-none flex justify-center pb-safe px-3">
        <button
          type="button"
          onClick={onToggleCollapse}
          data-testid="dock-expand-btn"
          aria-label="Show controls"
          className="pointer-events-auto surface-elevated rounded-xl px-4 min-h-[44px] flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.97]"
        >
          <ChevronUp className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>Controls</span>
        </button>
      </div>
    );
  }

  return (
    <>
      {/* NATIVE EDITORIAL MOBILE BOTTOM SHEET (Dimmed backdrop prevents text bleed-through) */}
      {(mode === 'reading' || mode === 'mine') && isPortrait && mobileToolsOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Diary tools and preferences"
          data-testid="mobile-tools-drawer"
        >
          {/* Soft backdrop scrim */}
          <button
            type="button"
            aria-label="Close diary tools"
            onClick={() => onChangeMobileToolsOpen(false)}
            className="absolute inset-0 bg-black/48 glass-backdrop cursor-default"
          />

          {/* Solid high-craft tactile sheet */}
          <div className="relative z-10 w-full max-w-md mx-auto surface-sheet rounded-t-[28px] border-b-0 px-4 pt-2.5 pb-safe animate-sheet-up max-h-[82dvh] overflow-y-auto editorial-scroll">
            {/* Tactile Grab Handle */}
            <div
              className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/18 mx-auto mb-3"
              aria-hidden="true"
            />

            {/* Clean Sheet Header */}
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-black/8 dark:border-white/8">
              <div className="min-w-0">
                <h2 className="font-editorial text-[16px] font-medium text-[var(--ink-primary)] truncate leading-tight">
                  {activeBook.title}
                </h2>
                <p className="text-[11.5px] text-[var(--ink-muted)] truncate mt-0.5">
                  {activeBook.penName} · {activeBook.primaryMood}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onChangeMobileToolsOpen(false);
                    onToggleCollapse();
                  }}
                  className="min-h-[36px] px-2.5 rounded-lg text-[11.5px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
                >
                  Hide bar
                </button>
                <button
                  type="button"
                  onClick={() => onChangeMobileToolsOpen(false)}
                  aria-label="Close menu"
                  className="min-w-[38px] min-h-[38px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] transition-tactile active:scale-[0.95]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Section 1: High-Intent Featured Rows (Visibility/Resonance + Music) */}
            <div className="flex flex-col gap-2 mb-3.5">
              {mode === 'mine' ? (
                <button
                  type="button"
                  onClick={() => {
                    onRequestVisibilityToggle();
                  }}
                  data-testid="mobile-visibility-btn"
                  className={`w-full min-h-[58px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-tactile active:scale-[0.99] ${
                    activeBook.visibility === 'public'
                      ? 'bg-[var(--accent-primary)]/14 border border-[var(--accent-primary)]/30'
                      : 'surface-subtle'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        activeBook.visibility === 'public'
                          ? 'bg-[var(--accent-primary)] text-[#FAF8F5]'
                          : 'bg-black/6 dark:bg-white/8 text-[var(--ink-primary)]'
                      }`}
                    >
                      {activeBook.visibility === 'public' ? (
                        <Globe className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 leading-tight">
                      <p className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                        {activeBook.visibility === 'public' ? 'Live on 2026 Wall' : 'Private Diary'}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                        {activeBook.visibility === 'public'
                          ? 'Visible to all visitors · Tap to manage'
                          : 'Only on this device · Publish when ready'}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--ink-muted)] shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onToggleResonance}
                  data-testid="mobile-resonate-btn"
                  className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-tactile active:scale-[0.99] ${
                    hasResonated
                      ? 'bg-[var(--accent-primary)]/14 border border-[var(--accent-primary)]/30'
                      : 'surface-subtle'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        hasResonated
                          ? 'bg-[var(--accent-primary)] text-[#FAF8F5]'
                          : 'bg-black/6 dark:bg-white/8 text-[var(--accent-primary)]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${hasResonated ? 'fill-current' : ''}`} />
                    </div>
                    <div className="min-w-0 leading-tight">
                      <p className="text-[13px] font-semibold text-[var(--ink-primary)]">
                        {hasResonated ? 'You resonated with this diary' : 'I felt this'}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] mt-0.5">
                        Leave a quiet, anonymous note of solidarity
                      </p>
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--ink-primary)] shrink-0">
                    {resonanceCount}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onOpenMusicModal();
                }}
                data-testid="mobile-music-btn"
                className={`w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl flex items-center justify-between gap-3 text-left transition-tactile active:scale-[0.99] ${
                  hasActiveMusicOrAmbient
                    ? 'bg-[var(--accent-primary)]/12 border border-[var(--accent-primary)]/25'
                    : 'surface-subtle'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      hasActiveMusicOrAmbient
                        ? 'bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]'
                        : 'bg-black/6 dark:bg-white/8 text-[var(--ink-primary)]'
                    }`}
                  >
                    <Music className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 leading-tight">
                    <p className="text-[13px] font-semibold text-[var(--ink-primary)] truncate">
                      Music &amp; Room Ambience
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate mt-0.5">
                      {hasActiveMusicOrAmbient
                        ? 'Soundtrack or ambient room active'
                        : 'Attach a YouTube song, rain, or fireplace'}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[var(--accent-primary)] shrink-0">
                  {hasActiveMusicOrAmbient ? 'Edit' : 'Add'}
                </span>
              </button>
            </div>

            {/* Section 2: Clean 3-Tile Studio Row (no duplicate Edit button!) */}
            <div
              className={`grid gap-2 mb-3.5 ${
                mode === 'mine' ? 'grid-cols-3' : photoCount > 0 ? 'grid-cols-3' : 'grid-cols-2'
              }`}
            >
              {mode === 'mine' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenCoverEditor();
                    }}
                    data-testid="mobile-cover-btn"
                    className="min-h-[68px] px-2 py-2.5 rounded-2xl surface-subtle flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
                  >
                    <Palette className="w-[18px] h-[18px] text-[var(--accent-primary)]" />
                    <span>Cover</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onChangeMobileToolsOpen(false);
                      onAddSpread();
                    }}
                    data-testid="mobile-add-spread-btn"
                    className="min-h-[68px] px-2 py-2.5 rounded-2xl surface-subtle flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
                  >
                    <Plus className="w-[18px] h-[18px] text-[var(--ink-primary)]" />
                    <span>Add Spread</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  onChangeMobileToolsOpen(false);
                  onExportCurrentPagePng();
                }}
                data-testid="mobile-export-png-btn"
                className="min-h-[68px] px-2 py-2.5 rounded-2xl surface-subtle flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
              >
                <Download className="w-[18px] h-[18px] text-[var(--ink-muted)]" />
                <span>Save PNG</span>
              </button>

              {mode === 'reading' && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenReaderView();
                  }}
                  className="min-h-[68px] px-2 py-2.5 rounded-2xl surface-subtle flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
                >
                  <BookOpenText className="w-[18px] h-[18px] text-[var(--accent-primary)]" />
                  <span>Read Text</span>
                </button>
              )}

              {photoCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onInspectPolaroids();
                  }}
                  className={`min-h-[68px] px-2 py-2.5 rounded-2xl surface-subtle flex flex-col items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96] ${
                    mode === 'mine' ? 'col-span-3 min-h-[46px] flex-row gap-2' : ''
                  }`}
                >
                  <Image className="w-[18px] h-[18px] text-[var(--ink-muted)]" />
                  <span>Inspect {photoCount === 1 ? 'Photo' : `${photoCount} Photos`}</span>
                </button>
              )}
            </div>

            {/* Quiet destructive spread removal (isolated so users never mis-tap it) */}
            {mode === 'mine' && totalSpreads > 1 && (
              <button
                type="button"
                onClick={() => {
                  onChangeMobileToolsOpen(false);
                  onDeleteSpread();
                }}
                className="w-full min-h-[42px] mb-3 px-3 rounded-xl border border-red-500/20 bg-red-500/6 flex items-center justify-center gap-2 text-xs font-medium text-red-700 dark:text-red-400 transition-tactile active:scale-[0.99]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Current Spread</span>
              </button>
            )}

            {/* Section 3: Quiet Unified Preferences Strip */}
            <div className="pt-2.5 border-t border-black/8 dark:border-white/8 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={onToggleTheme}
                className="min-h-[44px] px-2 rounded-xl surface-subtle flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
              >
                {isDark ? <Sun className="w-3.5 h-3.5 text-[var(--accent-primary)]" /> : <Moon className="w-3.5 h-3.5 text-[var(--ink-muted)]" />}
                <span>{isDark ? 'Sunlit' : 'Evening'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="min-h-[44px] px-2 rounded-xl surface-subtle flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5 text-[var(--ink-muted)]" /> : <Volume2 className="w-3.5 h-3.5 text-[var(--ink-primary)]" />}
                <span>{isMuted ? 'Muted' : 'Sound'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onOpenTour();
                }}
                data-testid="mobile-tour-btn"
                className="min-h-[44px] px-2 rounded-xl surface-subtle flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
              >
                <Compass className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Guide</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MAIN BOTTOM FLOATING DOCK */}
      <div className="fixed bottom-0 inset-x-0 z-20 pointer-events-none px-2.5 sm:px-6 pb-safe">
        <div className="mx-auto max-w-6xl flex flex-col items-center gap-2">
          {/* WALL MODE DOCK */}
          {mode === 'wall' && (
            <div
              key="wall-mode-dock"
              className="pointer-events-auto w-full max-w-md sm:max-w-none surface-elevated rounded-2xl p-2 sm:p-3 flex flex-col gap-2 animate-dock-enter"
            >
              {/* Hovered book metadata preview (desktop) */}
              {hoveredBook && (
                <div className="hidden sm:flex items-center justify-between px-2 text-xs text-[var(--ink-muted)]">
                  <span className="truncate">
                    <strong className="font-editorial font-medium text-[var(--ink-primary)]">
                      {hoveredBook.title}
                    </strong>
                    {' · '}
                    {hoveredBook.penName}
                    {' · '}
                    {hoveredBook.primaryMood}
                  </span>
                  <span className="font-mono-tabular shrink-0 ml-3">
                    {hoveredBook.spreads.length}{' '}
                    {hoveredBook.spreads.length === 1 ? 'spread' : 'spreads'}
                  </span>
                </div>
              )}

              {/* Quick-browse 6-book shelf strip + pinned Previous / Next pagination */}
              {wallBooks.length > 0 && (
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 flex-1 min-w-0"
                    aria-label={`Public 2026 diaries, page ${wallPageIndex + 1} of ${wallTotalPages}`}
                  >
                    {wallBooks.map((book) => (
                      <button
                        key={book.id}
                        type="button"
                        onClick={() => onSelectWallBook(book)}
                        data-testid={`wall-book-card-${book.id}`}
                        className="shrink-0 min-h-[44px] px-3 py-1.5 rounded-xl surface-subtle hover:opacity-95 text-left flex items-center gap-2.5 transition-tactile active:scale-[0.98]"
                      >
                        <span
                          className="w-2.5 h-6 rounded-[3px] shrink-0 shadow-xs ring-1 ring-black/10 dark:ring-white/15"
                          style={{ backgroundColor: book.coverColor }}
                          aria-hidden="true"
                        />
                        <span className="flex flex-col leading-tight max-w-[132px] sm:max-w-[162px]">
                          <span className="font-editorial text-xs sm:text-sm font-medium text-[var(--ink-primary)] truncate">
                            {book.title}
                          </span>
                          <span className="text-[11px] text-[var(--ink-muted)] truncate flex items-center gap-1">
                            {book.soundtrack && (
                              <Music
                                className="w-3 h-3 text-[var(--accent-primary)] shrink-0"
                                aria-label="Includes soundtrack"
                              />
                            )}
                            <span className="truncate">
                              {book.penName} · {book.primaryMood}
                            </span>
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>

                  {wallTotalPages > 1 && (
                    <nav
                      aria-label="Confession wall shelf pages"
                      className="flex items-center gap-1 shrink-0 pl-1.5 border-l border-black/10 dark:border-white/10"
                    >
                      <button
                        type="button"
                        onClick={onPrevWallPage}
                        disabled={wallPageIndex <= 0}
                        data-testid="wall-prev-page-btn"
                        aria-label="Previous 6 books"
                        title="Previous 6 books"
                        className="min-w-[38px] sm:min-w-[40px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 hover:opacity-95 transition-tactile active:scale-[0.96]"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span
                        data-testid="wall-page-indicator"
                        title={`Showing 6 books per page (${wallTotalCount} total)`}
                        className="font-mono-tabular text-[11px] sm:text-xs font-medium text-[var(--ink-primary)] px-1 whitespace-nowrap select-none"
                      >
                        {wallPageIndex + 1} / {wallTotalPages}
                      </span>
                      <button
                        type="button"
                        onClick={onNextWallPage}
                        disabled={wallPageIndex >= wallTotalPages - 1}
                        data-testid="wall-next-page-btn"
                        aria-label="Next 6 books"
                        title="Next 6 books"
                        className="min-w-[38px] sm:min-w-[40px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 hover:opacity-95 transition-tactile active:scale-[0.96]"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </nav>
                  )}
                </div>
              )}

              {/* Mood Filters + Utility Toggles */}
              <div
                className={`flex items-center justify-between gap-1.5 sm:gap-2 ${
                  wallBooks.length > 0 ? 'border-t border-black/8 dark:border-white/8 pt-1.5' : ''
                }`}
              >
                <div
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar scroll-fade-right sm:[mask-image:none] flex-1 pr-4 sm:pr-0"
                  role="tablist"
                  aria-label="Filter diaries by 2026 mood"
                >
                  {(['All', ...MOOD_TAGS] as const).map((mood) => {
                    const active = moodFilter === mood;
                    return (
                      <button
                        key={mood}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => onChangeMoodFilter(mood)}
                        data-testid={`mood-filter-${mood.toLowerCase().replace(/\s+/g, '-')}`}
                        className={`shrink-0 min-h-[38px] px-3 rounded-lg text-xs font-medium transition-tactile active:scale-[0.95] whitespace-nowrap ${
                          active
                            ? 'btn-accent-glass animate-tab-pop'
                            : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/4 dark:hover:bg-white/6'
                        }`}
                      >
                        {mood}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-0.5 shrink-0 pl-1 border-l border-black/8 dark:border-white/10">
                  <button
                    type="button"
                    onClick={onOpenTour}
                    aria-label="Take a quick tour of 2026 Unspoken"
                    title="Quick Tour"
                    data-testid="wall-tour-btn"
                    className="min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--accent-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                  >
                    <Compass className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onOpenMusicModal}
                    aria-label="Music and room atmosphere"
                    data-testid="wall-music-btn"
                    className={`min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-tactile ${
                      hasActiveMusicOrAmbient
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <Music className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={isMuted ? 'Unmute paper sound' : 'Mute paper sound'}
                    data-testid="toggle-mute-btn"
                    className="min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={isDark ? 'Switch to sunlit theme' : 'Switch to evening theme'}
                    data-testid="toggle-theme-btn"
                    className="min-w-[40px] sm:min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    aria-label="Hide controls"
                    className="hidden sm:flex min-w-[44px] min-h-[44px] rounded-xl items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* READING / MY DIARY MODE DOCK */}
          {(mode === 'reading' || mode === 'mine') && (
            <>
              {/* PORTRAIT MOBILE THUMB BAR (Zero cramping even at 360px) */}
              {isPortrait ? (
                <div
                  key={`portrait-book-dock-${mode}`}
                  className="pointer-events-auto w-full max-w-md surface-elevated rounded-2xl px-2.5 py-2 flex flex-col gap-1.5 animate-dock-enter"
                >
                  {/* Quiet Editorial Metadata Strip */}
                  <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-[var(--ink-muted)]">
                    <span className="truncate">
                      <span className="font-editorial font-medium text-[var(--ink-primary)]">
                        {activeBook.title}
                      </span>
                      {' · '}
                      {mode === 'mine'
                        ? activeBook.visibility === 'public'
                          ? 'Public'
                          : 'Private'
                        : activeBook.primaryMood}
                    </span>
                    <span className="font-mono-tabular shrink-0 text-[10.5px]">
                      {mobilePageFocus === 'left'
                        ? `p. ${leftPageNum}`
                        : mobilePageFocus === 'right'
                        ? `p. ${rightPageNum}`
                        : `p. ${leftPageNum}–${rightPageNum}`}
                      {' · '}
                      {spreadIndex + 1}/{totalSpreads}
                    </span>
                  </div>

                  {/* Balanced Thumb Control Row: Prev | Left / Right / Full | Next | Reader | Menu */}
                  <div className="flex items-center justify-between gap-1.5">
                    <button
                      type="button"
                      onClick={onStepPrev}
                      disabled={!canStepPrev}
                      data-testid="step-prev-btn"
                      aria-label="Previous page"
                      className="min-w-[40px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 transition-tactile active:scale-[0.94] shrink-0"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>

                    {/* Clean Uncramped Single-Page / Full-Spread Focus Switcher */}
                    <div
                      className="flex-1 min-w-0 surface-subtle rounded-xl p-1 flex items-center gap-0.5 min-h-[44px]"
                      role="group"
                      aria-label="Page reading view"
                    >
                      {(['left', 'right', 'spread'] as const).map((focus) => {
                        const active = mobilePageFocus === focus;
                        return (
                          <button
                            key={focus}
                            type="button"
                            onClick={() => onChangeMobilePageFocus(focus)}
                            data-testid={`mobile-focus-${focus}`}
                            aria-pressed={active}
                            className={`flex-1 min-w-0 min-h-[36px] px-1.5 rounded-lg text-[11.5px] font-medium whitespace-nowrap transition-tactile active:scale-[0.95] ${
                              active
                                ? 'bg-white/95 dark:bg-[#352a22]/95 text-[var(--ink-primary)] shadow-xs ring-1 ring-black/6 dark:ring-white/12 animate-tab-pop'
                                : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                            }`}
                          >
                            {focus === 'left' ? 'Left' : focus === 'right' ? 'Right' : 'Full'}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={onStepNext}
                      disabled={!canStepNext}
                      data-testid="step-next-btn"
                      aria-label="Next page"
                      className="min-w-[40px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 transition-tactile active:scale-[0.94] shrink-0"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>

                    <button
                      type="button"
                      onClick={onOpenReaderView}
                      data-testid="mobile-quick-reader-btn"
                      aria-label="Open clean text reader view"
                      className="min-w-[42px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] transition-tactile active:scale-[0.94] shrink-0"
                    >
                      <BookOpenText className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onChangeMobileToolsOpen(!mobileToolsOpen)}
                      data-testid="mobile-tools-toggle"
                      aria-expanded={mobileToolsOpen}
                      aria-label="Diary tools and settings"
                      className={`min-w-[42px] min-h-[44px] rounded-xl flex items-center justify-center transition-tactile active:scale-[0.94] shrink-0 ${
                        mobileToolsOpen
                          ? 'btn-accent-glass'
                          : 'surface-subtle text-[var(--ink-primary)]'
                      }`}
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                /* DESKTOP SINGLE-ROW UNIFIED DOCK */
                <div
                  key={`desktop-book-dock-${mode}`}
                  className="pointer-events-auto w-full surface-elevated rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3 animate-dock-enter"
                >
                  {/* Page Turn Controls + Metadata */}
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={onStepPrev}
                      disabled={spreadIndex <= 0}
                      data-testid="step-prev-btn"
                      aria-label="Previous spread"
                      className="min-w-[40px] min-h-[40px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 transition-tactile active:scale-[0.96]"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span
                      className="font-mono-tabular text-xs text-[var(--ink-muted)] px-1 whitespace-nowrap"
                      data-testid="spread-counter"
                    >
                      Spread {spreadIndex + 1} / {totalSpreads}
                    </span>
                    <button
                      type="button"
                      onClick={onStepNext}
                      disabled={spreadIndex >= totalSpreads - 1}
                      data-testid="step-next-btn"
                      aria-label="Next spread"
                      className="min-w-[40px] min-h-[40px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 transition-tactile active:scale-[0.96]"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    <div className="hidden lg:flex items-center gap-2 pl-2.5 border-l border-black/10 dark:border-white/10 min-w-0">
                      <span className="font-editorial text-sm font-medium text-[var(--ink-primary)] truncate max-w-[190px]">
                        {activeBook.title}
                      </span>
                      <span className="hidden xl:inline text-xs text-[var(--ink-muted)] truncate max-w-[140px]">
                        · {activeBook.primaryMood}
                      </span>
                    </div>
                  </div>

                  {/* Contextual Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={onOpenMusicModal}
                      data-testid="desktop-music-btn"
                      className={`min-h-[40px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-tactile ${
                        hasActiveMusicOrAmbient
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                          : 'surface-subtle text-[var(--ink-primary)] hover:opacity-90'
                      }`}
                    >
                      <Music className="w-3.5 h-3.5" />
                      <span>Music</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenReaderView}
                      data-testid="desktop-reader-view-btn"
                      className="min-h-[40px] px-3 rounded-xl surface-subtle flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)] hover:opacity-90 transition-tactile"
                    >
                      <BookOpenText className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>Read Text</span>
                    </button>

                    {mode === 'reading' && (
                      <button
                        type="button"
                        onClick={onToggleResonance}
                        data-testid="desktop-resonate-btn"
                        aria-pressed={hasResonated}
                        className={`min-h-[40px] px-3 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-tactile ${
                          hasResonated
                            ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                            : 'surface-subtle text-[var(--ink-primary)] hover:opacity-90'
                        }`}
                      >
                        <Heart className={`w-3.5 h-3.5 ${hasResonated ? 'fill-current' : ''}`} />
                        <span className="font-mono-tabular">{resonanceCount}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={onExportCurrentPagePng}
                      data-testid="desktop-export-png-btn"
                      aria-label="Save page as keepsake image"
                      className="min-w-[40px] min-h-[40px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    {photoCount > 0 && (
                      <button
                        type="button"
                        onClick={onInspectPolaroids}
                        data-testid="inspect-polaroids-btn"
                        className="min-h-[40px] px-3 rounded-xl surface-subtle flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)] hover:opacity-90 transition-tactile"
                      >
                        <Image className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                        <span>Photos ({photoCount})</span>
                      </button>
                    )}

                    {mode === 'mine' && (
                      <>
                        <button
                          type="button"
                          onClick={onAddSpread}
                          data-testid="add-spread-btn"
                          className="min-h-[40px] px-3 rounded-xl surface-subtle flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)] hover:opacity-90 transition-tactile"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Spread</span>
                        </button>

                        {totalSpreads > 1 && (
                          <button
                            type="button"
                            onClick={onDeleteSpread}
                            data-testid="delete-spread-btn"
                            aria-label="Delete current spread"
                            className="min-w-[40px] min-h-[40px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400 transition-tactile"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={onOpenCoverEditor}
                          data-testid="cover-editor-btn"
                          className="min-h-[40px] px-3 rounded-xl surface-subtle flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)] hover:opacity-90 transition-tactile"
                        >
                          <Palette className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                          <span>Cover</span>
                        </button>

                        <button
                          type="button"
                          onClick={onRequestVisibilityToggle}
                          data-testid="visibility-toggle-btn"
                          className="min-h-[40px] px-3 rounded-xl surface-subtle flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)] hover:opacity-90 transition-tactile"
                        >
                          {activeBook.visibility === 'public' ? (
                            <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
                          )}
                          <span>{activeBook.visibility === 'public' ? 'Public' : 'Private'}</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={onOpenTour}
                      data-testid="desktop-tour-btn"
                      aria-label="Take a quick tour of 2026 Unspoken"
                      title="Quick Tour"
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--accent-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                    >
                      <Compass className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={onToggleMute}
                      aria-label={isMuted ? 'Unmute paper sound' : 'Mute paper sound'}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={onToggleTheme}
                      aria-label={isDark ? 'Switch to sunlit theme' : 'Switch to evening theme'}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
                    >
                      {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={onToggleCollapse}
                      aria-label="Hide controls"
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};
