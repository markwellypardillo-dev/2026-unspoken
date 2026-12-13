import React, { useState } from 'react';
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
  PenLine,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MOOD_TAGS, type AppMode, type DiaryBook, type MobilePageFocus, type MoodTag } from '../types/diary';

interface BottomControlDockProps {
  mode: AppMode;
  isPortrait: boolean;
  mobilePageFocus: MobilePageFocus;
  onChangeMobilePageFocus: (focus: MobilePageFocus) => void;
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
  onOpenPageEditor,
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
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);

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
          className="pointer-events-auto surface-elevated rounded-xl px-4 min-h-[44px] flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)] transition-tactile active:scale-[0.98]"
        >
          <ChevronUp className="w-4 h-4 text-[var(--ink-muted)]" aria-hidden="true" />
          <span>Controls</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-20 pointer-events-none px-2.5 sm:px-6 pb-safe">
      <div className="mx-auto max-w-5xl flex flex-col items-center gap-2">
        {/* WALL MODE DOCK */}
        {mode === 'wall' && (
          <div className="pointer-events-auto w-full surface-elevated rounded-2xl p-2 sm:p-3 flex flex-col gap-2">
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

            {/* Quick-browse 6-book shelf strip + pinned Previous / Next pagination (hidden cleanly when desk is empty) */}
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
                        className="w-2.5 h-6 rounded-xs shrink-0"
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
              className={`flex items-center justify-between gap-2 ${
                wallBooks.length > 0 ? 'border-t border-black/8 dark:border-white/8 pt-1.5' : ''
              }`}
            >
              <div
                className="flex items-center gap-1 overflow-x-auto no-scrollbar scroll-fade-right sm:[mask-image:none] flex-1 pr-5 sm:pr-0"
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
                      className={`shrink-0 min-h-[38px] px-3 rounded-lg text-xs font-medium transition-tactile whitespace-nowrap ${
                        active
                          ? 'bg-[var(--accent-primary)] text-[#FAF6F0]'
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
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--accent-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                >
                  <Compass className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenMusicModal}
                  aria-label="Music and room atmosphere"
                  data-testid="wall-music-btn"
                  className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-tactile ${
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
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={isDark ? 'Switch to sunlit theme' : 'Switch to evening theme'}
                  data-testid="toggle-theme-btn"
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5 transition-tactile"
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
            {/* Mobile expandable secondary tool sheet (keeps main thumb bar ultra-compact) */}
            {isPortrait && mobileToolsOpen && (
              <div
                className="pointer-events-auto w-full surface-float rounded-2xl p-2.5 flex flex-col gap-1.5"
                data-testid="mobile-tools-drawer"
              >
                <div className="flex items-center justify-between px-1 pb-1 border-b border-black/5 dark:border-white/5">
                  <span className="text-xs font-medium text-[var(--ink-muted)] truncate">
                    {activeBook.title} · {activeBook.penName}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleCollapse}
                    className="text-xs text-[var(--ink-muted)] px-2 py-1"
                  >
                    Hide bar
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileToolsOpen(false);
                      onOpenMusicModal();
                    }}
                    data-testid="mobile-music-btn"
                    className={`col-span-2 min-h-[46px] px-3.5 rounded-xl flex items-center justify-between gap-2 text-xs font-medium transition-tactile ${
                      hasActiveMusicOrAmbient
                        ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                        : 'surface-subtle text-[var(--ink-primary)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Music className="w-4 h-4 shrink-0" />
                      <span>
                        {mode === 'mine'
                          ? 'Diary YouTube Music & Ambience'
                          : 'YouTube Music & Room Ambience'}
                      </span>
                    </span>
                    <span className="text-[11px] opacity-80">
                      {hasActiveMusicOrAmbient ? 'Active' : 'Add link'}
                    </span>
                  </button>

                  {mode === 'reading' && (
                    <button
                      type="button"
                      onClick={onToggleResonance}
                      data-testid="mobile-resonate-btn"
                      className={`min-h-[44px] px-3 rounded-xl flex items-center gap-2 text-xs font-medium transition-tactile ${
                        hasResonated
                          ? 'bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                          : 'surface-subtle text-[var(--ink-primary)]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${hasResonated ? 'fill-current' : ''}`} />
                      <span>
                        {hasResonated ? 'Felt this' : 'I felt this'} · {resonanceCount}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setMobileToolsOpen(false);
                      onExportCurrentPagePng();
                    }}
                    data-testid="mobile-export-png-btn"
                    className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    <Download className="w-4 h-4 text-[var(--ink-muted)]" />
                    <span>Save Page Image</span>
                  </button>
                  {mode === 'mine' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileToolsOpen(false);
                          onOpenPageEditor();
                        }}
                        className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                      >
                        <PenLine className="w-4 h-4 text-[var(--accent-primary)]" />
                        <span>Edit Current Page</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMobileToolsOpen(false);
                          onOpenCoverEditor();
                        }}
                        data-testid="mobile-cover-btn"
                        className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                      >
                        <Palette className="w-4 h-4 text-[var(--ink-muted)]" />
                        <span>Cover & Identity</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMobileToolsOpen(false);
                          onRequestVisibilityToggle();
                        }}
                        data-testid="mobile-visibility-btn"
                        className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                      >
                        {activeBook.visibility === 'public' ? (
                          <Globe className="w-4 h-4 text-[var(--accent-primary)]" />
                        ) : (
                          <Lock className="w-4 h-4 text-[var(--ink-muted)]" />
                        )}
                        <span>
                          {activeBook.visibility === 'public' ? 'Public on Wall' : 'Private Diary'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setMobileToolsOpen(false);
                          onAddSpread();
                        }}
                        data-testid="mobile-add-spread-btn"
                        className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                      >
                        <Plus className="w-4 h-4 text-[var(--ink-muted)]" />
                        <span>Add Spread</span>
                      </button>

                      {totalSpreads > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileToolsOpen(false);
                            onDeleteSpread();
                          }}
                          className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete Spread</span>
                        </button>
                      )}
                    </>
                  )}

                  {photoCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMobileToolsOpen(false);
                        onInspectPolaroids();
                      }}
                      className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                    >
                      <Image className="w-4 h-4 text-[var(--ink-muted)]" />
                      <span>Inspect {photoCount === 1 ? 'Photo' : `${photoCount} Photos`}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onToggleMute}
                    className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    <span>{isMuted ? 'Sound Off' : 'Paper Sound On'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="min-h-[44px] px-3 rounded-xl surface-subtle flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                    <span>{isDark ? 'Sunlit Desk' : 'Evening Lamp'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileToolsOpen(false);
                      onOpenTour();
                    }}
                    data-testid="mobile-tour-btn"
                    className="col-span-2 min-h-[44px] px-3.5 rounded-xl surface-subtle flex items-center justify-between gap-2 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    <span className="flex items-center gap-2">
                      <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                      <span>Quick Tour &amp; App Guide</span>
                    </span>
                    <span className="text-[11px] text-[var(--ink-muted)]">6 chapters</span>
                  </button>
                </div>
              </div>
            )}

            {/* PORTRAIT MOBILE THUMB BAR */}
            {isPortrait ? (
              <div className="pointer-events-auto w-full surface-elevated rounded-2xl px-2.5 py-2 flex flex-col gap-1.5">
                {/* Clean unboxed metadata strip */}
                <div className="flex items-center justify-between px-1 text-[11px] text-[var(--ink-muted)]">
                  <span className="truncate pr-2">
                    <span className="font-editorial font-medium text-[var(--ink-primary)]">
                      {activeBook.title}
                    </span>
                    {' · '}
                    {activeBook.primaryMood}
                  </span>
                  <span className="font-mono-tabular shrink-0">
                    {mobilePageFocus === 'left'
                      ? `p. ${leftPageNum}`
                      : mobilePageFocus === 'right'
                      ? `p. ${rightPageNum}`
                      : `p. ${leftPageNum}–${rightPageNum}`}
                    {' · '}
                    {spreadIndex + 1}/{totalSpreads}
                  </span>
                </div>

                {/* Primary Thumb Row: Prev | Left / Right / Full | Next | Tools */}
                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={onStepPrev}
                    disabled={!canStepPrev}
                    data-testid="step-prev-btn"
                    aria-label="Previous page"
                    className="min-w-[44px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 transition-tactile active:scale-[0.96]"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>

                  {/* Single-page / Full-spread Camera Focus Switcher */}
                  <div
                    className="flex-1 surface-subtle rounded-xl p-1 flex items-center gap-1 min-h-[44px]"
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
                          className={`flex-1 min-h-[36px] rounded-lg text-xs font-medium transition-tactile ${
                            active
                              ? 'surface-elevated text-[var(--ink-primary)]'
                              : 'text-[var(--ink-muted)]'
                          }`}
                        >
                          {focus === 'left' ? 'Left' : focus === 'right' ? 'Right' : 'Spread'}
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
                    className="min-w-[44px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] disabled:opacity-35 transition-tactile active:scale-[0.96]"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>

                  <button
                    type="button"
                    onClick={onOpenReaderView}
                    data-testid="mobile-quick-reader-btn"
                    aria-label="Open clean text reader view"
                    className="min-w-[44px] min-h-[44px] rounded-xl surface-subtle flex items-center justify-center text-[var(--ink-primary)] transition-tactile active:scale-[0.96]"
                  >
                    <BookOpenText className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setMobileToolsOpen((o) => !o)}
                    data-testid="mobile-tools-toggle"
                    aria-expanded={mobileToolsOpen}
                    aria-label="Diary tools and settings"
                    className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-tactile ${
                      mobileToolsOpen
                        ? 'bg-[var(--ink-primary)] text-[var(--surface-elevated)]'
                        : 'surface-subtle text-[var(--ink-primary)]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              /* DESKTOP SINGLE-ROW UNIFIED DOCK */
              <div className="pointer-events-auto w-full surface-elevated rounded-2xl px-3.5 py-2 flex items-center justify-between gap-3">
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

                  <div className="hidden md:flex items-center gap-2 pl-2 border-l border-black/10 dark:border-white/10 min-w-0">
                    <span className="font-editorial text-sm font-medium text-[var(--ink-primary)] truncate max-w-[180px]">
                      {activeBook.title}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] truncate">
                      · {activeBook.penName} · {activeBook.primaryMood}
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
  );
};
