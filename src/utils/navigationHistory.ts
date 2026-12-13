import type { AppMode, DiaryBook } from '../types/diary';

export type AppOverlayId =
  | 'none'
  | 'page-editor'
  | 'cover-editor'
  | 'visibility'
  | 'polaroid'
  | 'reader'
  | 'music'
  | 'tour'
  | 'mobile-tools';

export interface AppHistoryState {
  __unspokenNav: true;
  seq: number;
  mode: AppMode;
  readingBookId: string | null;
  overlay: AppOverlayId;
}

const VALID_MODES = new Set<AppMode>(['wall', 'reading', 'mine']);
const VALID_OVERLAYS = new Set<AppOverlayId>([
  'none',
  'page-editor',
  'cover-editor',
  'visibility',
  'polaroid',
  'reader',
  'music',
  'tour',
  'mobile-tools',
]);

export function createHistoryState(
  seq: number,
  mode: AppMode,
  readingBookId: string | null,
  overlay: AppOverlayId = 'none'
): AppHistoryState {
  return {
    __unspokenNav: true,
    seq: Math.max(0, Math.floor(seq)),
    mode,
    readingBookId: mode === 'reading' ? readingBookId : null,
    overlay,
  };
}

export function isAppHistoryState(raw: unknown): raw is AppHistoryState {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<AppHistoryState>;
  return (
    candidate.__unspokenNav === true &&
    typeof candidate.seq === 'number' &&
    Number.isFinite(candidate.seq) &&
    typeof candidate.mode === 'string' &&
    VALID_MODES.has(candidate.mode as AppMode) &&
    typeof candidate.overlay === 'string' &&
    VALID_OVERLAYS.has(candidate.overlay as AppOverlayId) &&
    (candidate.readingBookId === null || typeof candidate.readingBookId === 'string')
  );
}

export function areNavigationStatesEqual(
  a: Pick<AppHistoryState, 'mode' | 'readingBookId' | 'overlay'>,
  b: Pick<AppHistoryState, 'mode' | 'readingBookId' | 'overlay'>
): boolean {
  return (
    a.mode === b.mode &&
    a.overlay === b.overlay &&
    (a.mode === 'reading' ? a.readingBookId === b.readingBookId : true)
  );
}

export interface ResolvedPopState {
  mode: AppMode;
  readingBook: DiaryBook | null;
  overlay: AppOverlayId;
}

/**
 * Resolves a browser/device Back or Forward popstate payload into safe app UI state.
 * If the user navigates back to a public book that was unpublished, falls back cleanly to the Wall.
 */
export function resolvePopStateTarget(
  rawState: unknown,
  availableWallBooks: DiaryBook[],
  currentReadingBook: DiaryBook | null
): ResolvedPopState {
  if (!isAppHistoryState(rawState)) {
    return {
      mode: 'wall',
      readingBook: null,
      overlay: 'none',
    };
  }

  if (rawState.mode === 'reading') {
    const matched =
      availableWallBooks.find((b) => b.id === rawState.readingBookId) ??
      (currentReadingBook && currentReadingBook.id === rawState.readingBookId
        ? currentReadingBook
        : null);

    if (!matched) {
      return {
        mode: 'wall',
        readingBook: null,
        overlay: 'none',
      };
    }

    return {
      mode: 'reading',
      readingBook: matched,
      overlay: rawState.overlay,
    };
  }

  return {
    mode: rawState.mode,
    readingBook: rawState.mode === 'mine' ? currentReadingBook : null,
    overlay: rawState.overlay,
  };
}

/**
 * Returns true when dismissing an overlay via UI should call window.history.back()
 * so the device back stack stays 1:1 with the visible UI without phantom entries.
 */
export function shouldPopHistoryOnOverlayDismiss(
  currentHistoryState: unknown,
  activeOverlay: AppOverlayId
): boolean {
  if (activeOverlay === 'none') return false;
  if (!isAppHistoryState(currentHistoryState)) return false;
  return currentHistoryState.seq > 0 && currentHistoryState.overlay === activeOverlay;
}
