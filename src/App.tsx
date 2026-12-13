import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomControlDock } from './components/BottomControlDock';
import { EmptyWallInvitation } from './components/EmptyWallInvitation';
import { TopNavBar } from './components/TopNavBar';
import {
  publishOrUpdatePublicDiary,
  subscribeToPublicWallDiaries,
  togglePublicDiaryResonance,
  unpublishPublicDiary,
} from './services/cloudDiarySync';
import {
  addSpreadToDiary,
  createDefaultPersonalDiary,
  deleteSpreadFromDiary,
  diaryRepository,
  readDeviceResonances,
  saveDeviceResonances,
  updateDiaryAtmosphere,
  updateDiaryCover,
} from './services/diaryService';
import { resolveDeviceGuestIdentity, updateGuestPenName } from './services/guestIdentity';
import type {
  AmbientSoundscape,
  AppMode,
  CoverMaterial,
  DiaryBook,
  DiarySoundtrack,
  DiarySpread,
  DiaryVisibility,
  GuestIdentity,
  MobilePageFocus,
  MoodTag,
  ThemePreference,
} from './types/diary';
import { paperAudio } from './utils/audioFoley';
import {
  areNavigationStatesEqual,
  createHistoryState,
  isAppHistoryState,
  resolvePopStateTarget,
  shouldPopHistoryOnOverlayDismiss,
  type AppOverlayId,
} from './utils/navigationHistory';
import { markQuickTourSeen } from './utils/tourSteps';
import { WALL_BOOKS_PER_PAGE, paginateWallBooks } from './utils/wallPagination';

// Code-split the 3D WebGL stage and all secondary modals so mobile First Contentful Paint is instant
const StudioScene3D = lazy(() => import('./three/StudioScene3D'));
const CoverCustomizeModal = lazy(() =>
  import('./components/CoverCustomizeModal').then((m) => ({ default: m.CoverCustomizeModal }))
);
const MusicSoundtrackModal = lazy(() =>
  import('./components/MusicSoundtrackModal').then((m) => ({ default: m.MusicSoundtrackModal }))
);
const PageEditorModal = lazy(() =>
  import('./components/PageEditorModal').then((m) => ({ default: m.PageEditorModal }))
);
const PolaroidInspectModal = lazy(() =>
  import('./components/PolaroidInspectModal').then((m) => ({ default: m.PolaroidInspectModal }))
);
const QuickTourModal = lazy(() =>
  import('./components/QuickTourModal').then((m) => ({ default: m.QuickTourModal }))
);
const ReaderViewModal = lazy(() =>
  import('./components/ReaderViewModal').then((m) => ({ default: m.ReaderViewModal }))
);
const VisibilityDialog = lazy(() =>
  import('./components/VisibilityDialog').then((m) => ({ default: m.VisibilityDialog }))
);
const YouTubeMiniPlayer = lazy(() =>
  import('./components/YouTubeMiniPlayer').then((m) => ({ default: m.YouTubeMiniPlayer }))
);

function resolveSystemDark(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    if (mq.matches) return true;
    const lightMq = window.matchMedia('(prefers-color-scheme: light)');
    if (lightMq.matches) return false;
  }
  const hour = new Date().getHours();
  return hour >= 19 || hour < 6;
}

function detectPortraitViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 640 || window.innerWidth < window.innerHeight * 0.88;
}

export function App() {
  // Responsive mobile-first viewport state
  const [isPortrait, setIsPortrait] = useState<boolean>(() => detectPortraitViewport());
  const [mobilePageFocus, setMobilePageFocus] = useState<MobilePageFocus>('left');

  useEffect(() => {
    const onResize = () => {
      setIsPortrait(detectPortraitViewport());
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Theme state: automatic system-scheduled Light/Dark + manual toggle
  const [themePref, setThemePref] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem('unspoken2026_theme');
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // ignore
    }
    return 'system';
  });
  const [systemDark, setSystemDark] = useState<boolean>(() => resolveSystemDark());
  const isDark = themePref === 'system' ? systemDark : themePref === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [isDark]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const handleToggleTheme = () => {
    const next: ThemePreference = isDark ? 'light' : 'dark';
    setThemePref(next);
    try {
      localStorage.setItem('unspoken2026_theme', next);
    } catch {
      // ignore
    }
  };

  // Audio state
  const [isMuted, setIsMuted] = useState<boolean>(() => paperAudio.isMuted());
  const handleToggleMute = () => {
    setIsMuted(paperAudio.toggleMute());
  };

  // Core app state
  const [mode, setMode] = useState<AppMode>('wall');
  const [moodFilter, setMoodFilter] = useState<MoodTag | 'All'>('All');
  const [wallPageIndex, setWallPageIndex] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [guest, setGuest] = useState<GuestIdentity | null>(null);
  const [personalDiary, setPersonalDiary] = useState<DiaryBook>(() =>
    createDefaultPersonalDiary({
      guestId: 'guest-initializing',
      fingerprintHash: 'init',
      penName: 'Anonymous',
      createdAt: new Date().toISOString(),
    })
  );
  const [localWallBooks, setLocalWallBooks] = useState<DiaryBook[]>([]);
  const [cloudWallBooks, setCloudWallBooks] = useState<DiaryBook[]>([]);
  const [hasCloudSnapshot, setHasCloudSnapshot] = useState(false);
  const [readingBook, setReadingBook] = useState<DiaryBook | null>(null);
  const [hoveredBook, setHoveredBook] = useState<DiaryBook | null>(null);

  const [spreadIndex, setSpreadIndex] = useState(0);
  const [flipSignal, setFlipSignal] = useState<{ id: number; direction: 'next' | 'prev' } | null>(
    null
  );

  // Unified modal / bottom-sheet overlay state (synchronized 1:1 with device Back button)
  const [activeOverlay, setActiveOverlay] = useState<AppOverlayId>('none');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const showPageEditor = activeOverlay === 'page-editor';
  const showCoverEditor = activeOverlay === 'cover-editor';
  const showVisibilityDialog = activeOverlay === 'visibility';
  const showPolaroidInspect = activeOverlay === 'polaroid';
  const showReaderView = activeOverlay === 'reader';
  const showMusicModal = activeOverlay === 'music';
  const showQuickTour = activeOverlay === 'tour';
  const mobileToolsOpen = activeOverlay === 'mobile-tools';

  // Hardware Back-button / Browser History tracking refs
  const historySeqRef = useRef(0);
  const historyInitializedRef = useRef(false);
  const isRestoringHistoryRef = useRef(false);
  const replaceNextHistoryRef = useRef(false);
  const wallBooksRef = useRef<DiaryBook[]>([]);
  const readingBookRef = useRef<DiaryBook | null>(null);
  const modeRef = useRef<AppMode>('wall');

  // Music & Atmosphere state
  const [deskSoundtrack, setDeskSoundtrack] = useState<DiarySoundtrack | null>(null);
  const [soundtrackPlaying, setSoundtrackPlaying] = useState(false);
  const [playSessionKey, setPlaySessionKey] = useState<string>('init');
  const [playerDismissedKey, setPlayerDismissedKey] = useState<string | null>(null);
  const [activeAmbient, setActiveAmbient] = useState<AmbientSoundscape>('none');
  const [ambientVolume, setAmbientVolume] = useState<number>(() => paperAudio.getAmbientVolume());

  // Anonymous Quiet Resonance ("I felt this") per device
  const [resonances, setResonances] = useState<Record<string, boolean>>(() =>
    readDeviceResonances()
  );

  const announceStatus = useCallback((msg: string) => {
    setStatusNotice(msg);
  }, []);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 4200);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  // Initialize locked Guest Identity + Personal Diary + Live Shared Confession Wall
  const refreshWallBooks = useCallback(async (filter: MoodTag | 'All') => {
    const books = await diaryRepository.listPublicWallDiaries(filter);
    setLocalWallBooks(books);
  }, []);

  // Subscribe to real-time shared Firestore Confession Wall (sees books published by any visitor/device immediately)
  useEffect(() => {
    const unsubscribe = subscribeToPublicWallDiaries(
      (liveBooks) => {
        setCloudWallBooks(liveBooks);
        setHasCloudSnapshot(true);
      },
      () => {
        // Fallback gracefully to local storage if temporarily offline
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const resolvedGuest = await resolveDeviceGuestIdentity();
      if (!mounted) return;
      setGuest(resolvedGuest);
      const mine = await diaryRepository.getOrCreatePersonalDiary(resolvedGuest);
      if (!mounted) return;
      setPersonalDiary(mine);
      await refreshWallBooks('All');
      // If this device already published a public diary before cloud sync was enabled, sync it live automatically
      if (mine.visibility === 'public') {
        void publishOrUpdatePublicDiary(mine).catch(() => {
          // ignore transient offline errors on startup
        });
      }
    })();
    return () => {
      mounted = false;
    };
  }, [refreshWallBooks]);

  useEffect(() => {
    refreshWallBooks(moodFilter);
  }, [moodFilter, refreshWallBooks]);

  // Merge live cloud books (authoritative once connected) and apply active 2026 mood filter
  const wallBooks = useMemo(() => {
    const source = hasCloudSnapshot ? cloudWallBooks : localWallBooks;
    if (!moodFilter || moodFilter === 'All') return source;
    return source.filter(
      (book) =>
        book.primaryMood === moodFilter ||
        book.spreads.some((sp) => sp.left.mood === moodFilter || sp.right.mood === moodFilter)
    );
  }, [hasCloudSnapshot, cloudWallBooks, localWallBooks, moodFilter]);

  useEffect(() => {
    wallBooksRef.current = hasCloudSnapshot ? cloudWallBooks : localWallBooks;
  }, [hasCloudSnapshot, cloudWallBooks, localWallBooks]);

  useEffect(() => {
    readingBookRef.current = readingBook;
  }, [readingBook]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // Synchronize app tab/book/overlay navigation with device Back button (History API)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.history) return;

    if (!historyInitializedRef.current) {
      historyInitializedRef.current = true;
      const initial = createHistoryState(0, 'wall', null, 'none');
      try {
        window.history.replaceState(initial, '', window.location.href);
      } catch {
        // ignore sandbox history errors
      }
    }

    const onPopState = (event: PopStateEvent) => {
      const resolved = resolvePopStateTarget(
        event.state,
        wallBooksRef.current,
        readingBookRef.current
      );
      isRestoringHistoryRef.current = true;
      if (isAppHistoryState(event.state)) {
        historySeqRef.current = event.state.seq;
      } else {
        historySeqRef.current = 0;
      }

      if (resolved.mode !== modeRef.current) {
        paperAudio.playBookSettle();
      }
      setActiveOverlay(resolved.overlay);
      setHoveredBook(null);

      if (resolved.mode === 'reading' && resolved.readingBook) {
        setReadingBook(resolved.readingBook);
        setMode('reading');
      } else if (resolved.mode === 'mine') {
        setMode('mine');
      } else {
        setMode('wall');
        setSoundtrackPlaying((prev) => (deskSoundtrack ? prev : false));
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [deskSoundtrack]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.history || !historyInitializedRef.current) return;

    if (isRestoringHistoryRef.current) {
      isRestoringHistoryRef.current = false;
      replaceNextHistoryRef.current = false;
      return;
    }

    const currentReadingId = mode === 'reading' ? (readingBook?.id ?? null) : null;
    const currentHist = window.history.state;
    const desired = { mode, readingBookId: currentReadingId, overlay: activeOverlay };

    if (isAppHistoryState(currentHist) && areNavigationStatesEqual(currentHist, desired)) {
      replaceNextHistoryRef.current = false;
      return;
    }

    try {
      if (replaceNextHistoryRef.current && isAppHistoryState(currentHist)) {
        replaceNextHistoryRef.current = false;
        const replaced = createHistoryState(
          currentHist.seq,
          mode,
          currentReadingId,
          activeOverlay
        );
        window.history.replaceState(replaced, '', window.location.href);
      } else {
        historySeqRef.current += 1;
        const pushed = createHistoryState(
          historySeqRef.current,
          mode,
          currentReadingId,
          activeOverlay
        );
        window.history.pushState(pushed, '', window.location.href);
      }
    } catch {
      // ignore restricted history environments
    }
  }, [mode, readingBook?.id, activeOverlay]);

  const openOverlay = useCallback(
    (next: AppOverlayId) => {
      if (activeOverlay === 'mobile-tools' && next !== 'none' && next !== 'mobile-tools') {
        replaceNextHistoryRef.current = true;
      }
      setActiveOverlay(next);
    },
    [activeOverlay]
  );

  const closeOverlay = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      shouldPopHistoryOnOverlayDismiss(window.history.state, activeOverlay)
    ) {
      window.history.back();
      return;
    }
    setActiveOverlay('none');
  }, [activeOverlay]);

  // Keep currently opened public diary fresh if its author updates it or visitors resonate live
  useEffect(() => {
    if (!readingBook || !hasCloudSnapshot) return;
    const latest = cloudWallBooks.find((b) => b.id === readingBook.id);
    if (
      latest &&
      (latest.updatedAt !== readingBook.updatedAt ||
        latest.resonanceBase !== readingBook.resonanceBase)
    ) {
      setReadingBook(latest);
    }
  }, [cloudWallBooks, hasCloudSnapshot, readingBook]);

  const wallPagination = useMemo(
    () => paginateWallBooks(wallBooks, wallPageIndex, WALL_BOOKS_PER_PAGE),
    [wallBooks, wallPageIndex]
  );

  const handleChangeMoodFilter = useCallback((nextMood: MoodTag | 'All') => {
    setMoodFilter(nextMood);
    setWallPageIndex(0);
  }, []);

  const handlePrevWallPage = useCallback(() => {
    setWallPageIndex((prev) => {
      const next = Math.max(0, Math.min(wallPagination.totalPages - 1, prev) - 1);
      if (next !== prev) paperAudio.playBookSettle();
      return next;
    });
    setHoveredBook(null);
  }, [wallPagination.totalPages]);

  const handleNextWallPage = useCallback(() => {
    setWallPageIndex((prev) => {
      const next = Math.min(wallPagination.totalPages - 1, prev + 1);
      if (next !== prev) paperAudio.playBookSettle();
      return next;
    });
    setHoveredBook(null);
  }, [wallPagination.totalPages]);

  const activeBook = mode === 'reading' ? (readingBook ?? personalDiary) : personalDiary;
  const totalSpreads = Math.max(1, activeBook.spreads.length);

  // Trigger organic 3D curved page flip
  const triggerFlip = useCallback(
    (direction: 'next' | 'prev') => {
      if (direction === 'next' && spreadIndex < totalSpreads - 1) {
        paperAudio.playPageTurn('next');
        setFlipSignal({ id: Date.now() + Math.random(), direction: 'next' });
        if (isPortrait && mobilePageFocus !== 'spread') {
          setMobilePageFocus('left');
        }
      } else if (direction === 'prev' && spreadIndex > 0) {
        paperAudio.playPageTurn('prev');
        setFlipSignal({ id: Date.now() + Math.random(), direction: 'prev' });
        if (isPortrait && mobilePageFocus !== 'spread') {
          setMobilePageFocus('right');
        }
      }
    },
    [spreadIndex, totalSpreads, isPortrait, mobilePageFocus]
  );

  // Unified step navigation: on portrait phones steps Left -> Right -> Flip Spread seamlessly
  const handleStepNext = useCallback(() => {
    if (isPortrait && mobilePageFocus === 'left') {
      paperAudio.playBookSettle();
      setMobilePageFocus('right');
      return;
    }
    triggerFlip('next');
  }, [isPortrait, mobilePageFocus, triggerFlip]);

  const handleStepPrev = useCallback(() => {
    if (isPortrait && mobilePageFocus === 'right') {
      paperAudio.playBookSettle();
      setMobilePageFocus('left');
      return;
    }
    triggerFlip('prev');
  }, [isPortrait, mobilePageFocus, triggerFlip]);

  // Horizontal touch swipe on the 3D viewport: swipe left = advance page, swipe right = previous page
  const handleSwipeHorizontal = useCallback(
    (direction: 'left' | 'right') => {
      if (mode === 'wall') return;
      if (direction === 'left') {
        handleStepNext();
      } else {
        handleStepPrev();
      }
    },
    [mode, handleStepNext, handleStepPrev]
  );

  // Keyboard navigation for turning pages (and browsing Confession Wall shelves)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        showPageEditor ||
        showCoverEditor ||
        showVisibilityDialog ||
        showPolaroidInspect ||
        showReaderView ||
        showMusicModal ||
        showQuickTour
      )
        return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (mode === 'wall') {
        if (wallPagination.totalPages <= 1) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleNextWallPage();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrevWallPage();
        }
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    showPageEditor,
    showCoverEditor,
    showVisibilityDialog,
    showPolaroidInspect,
    showReaderView,
    showMusicModal,
    showQuickTour,
    wallPagination.totalPages,
    handlePrevWallPage,
    handleNextWallPage,
    handleStepNext,
    handleStepPrev,
  ]);

  const handleSelectWallBook = useCallback(
    (book: DiaryBook) => {
      paperAudio.playBookSettle();
      setActiveOverlay('none');
      setHoveredBook(null);
      setDeskSoundtrack(null);
      setPlayerDismissedKey(null);
      setReadingBook(book);
      setSpreadIndex(0);
      setMobilePageFocus('left');
      setMode('reading');
      if (book.soundtrack) {
        setPlaySessionKey(`book-${book.id}-${Date.now()}`);
        setSoundtrackPlaying(true);
        announceStatus(`Playing ${book.penName}'s diary song: ${book.soundtrack.title}`);
      } else {
        setSoundtrackPlaying(false);
      }
    },
    [announceStatus]
  );

  const handleSelectWall = useCallback(() => {
    if (mode !== 'wall') {
      paperAudio.playBookSettle();
    }
    setActiveOverlay('none');
    setMode('wall');
    setHoveredBook(null);
    if (!deskSoundtrack) {
      setSoundtrackPlaying(false);
    }
    refreshWallBooks(moodFilter);
  }, [mode, deskSoundtrack, moodFilter, refreshWallBooks]);

  const handleSelectMine = useCallback(() => {
    paperAudio.playBookSettle();
    setActiveOverlay('none');
    setDeskSoundtrack(null);
    setPlayerDismissedKey(null);
    setMode('mine');
    setMobilePageFocus('left');
    setSpreadIndex((prev) => Math.max(0, Math.min(prev, personalDiary.spreads.length - 1)));
    if (personalDiary.soundtrack) {
      setPlaySessionKey(`mine-${Date.now()}`);
      setSoundtrackPlaying(true);
    } else {
      setSoundtrackPlaying(false);
    }
  }, [personalDiary.spreads.length, personalDiary.soundtrack]);

  const handlePrimaryHeaderAction = useCallback(() => {
    if (mode === 'reading') {
      handleSelectWall();
    } else if (mode === 'mine') {
      openOverlay('page-editor');
    } else {
      handleSelectMine();
    }
  }, [mode, handleSelectWall, handleSelectMine, openOverlay]);

  const handleOpenTour = useCallback(() => {
    openOverlay('tour');
  }, [openOverlay]);

  const handleCloseTour = useCallback(() => {
    markQuickTourSeen();
    closeOverlay();
  }, [closeOverlay]);

  const handleStartDiaryFromTour = useCallback(() => {
    markQuickTourSeen();
    replaceNextHistoryRef.current = true;
    handleSelectMine();
  }, [handleSelectMine]);

  const syncIfPublic = useCallback(
    async (saved: DiaryBook): Promise<boolean> => {
      if (saved.visibility !== 'public') return true;
      try {
        await publishOrUpdatePublicDiary(saved);
        return true;
      } catch {
        announceStatus('Saved on this device — live wall sync will retry when online.');
        return false;
      }
    },
    [announceStatus]
  );

  const handleSaveSpread = async (updatedSpread: DiarySpread) => {
    const nextSpreads = personalDiary.spreads.map((sp, idx) =>
      idx === spreadIndex ? updatedSpread : sp
    );
    const saved = await diaryRepository.savePersonalDiary({
      ...personalDiary,
      spreads: nextSpreads,
    });
    setPersonalDiary(saved);
    if (saved.visibility === 'public') {
      await refreshWallBooks(moodFilter);
      const synced = await syncIfPublic(saved);
      if (synced) announceStatus('Spread saved & synced live to the 2026 Confession Wall.');
      return;
    }
    announceStatus('Spread saved onto your 3D diary.');
  };

  const handleSaveCover = async (patch: {
    penName: string;
    title: string;
    subtitle: string;
    coverMaterial: CoverMaterial;
    coverColor: string;
    foilColor: string;
    primaryMood: MoodTag;
    soundtrack: DiarySoundtrack | null;
  }) => {
    if (guest) {
      const updatedGuest = await updateGuestPenName(guest, patch.penName);
      setGuest(updatedGuest);
    }
    const updatedDiary = updateDiaryCover(personalDiary, patch);
    const saved = await diaryRepository.savePersonalDiary(updatedDiary);
    setPersonalDiary(saved);
    if (saved.visibility === 'public') {
      await refreshWallBooks(moodFilter);
      await syncIfPublic(saved);
    }
    if (saved.soundtrack) {
      setDeskSoundtrack(null);
      setPlayerDismissedKey(null);
      setPlaySessionKey(`cover-${Date.now()}`);
      setSoundtrackPlaying(true);
      announceStatus('Cover & diary song saved (plays automatically for readers).');
    } else {
      setSoundtrackPlaying(false);
      announceStatus('Book cover and pen-name updated.');
    }
  };

  const handleAddSpread = async () => {
    const { diary, newSpreadIndex } = addSpreadToDiary(personalDiary);
    const saved = await diaryRepository.savePersonalDiary(diary);
    setPersonalDiary(saved);
    setSpreadIndex(newSpreadIndex);
    setMobilePageFocus('left');
    paperAudio.playPageTurn('next');
    await syncIfPublic(saved);
    announceStatus(`Added Spread ${newSpreadIndex + 1}.`);
  };

  const handleDeleteSpread = async () => {
    if (personalDiary.spreads.length <= 1) return;
    const { diary, nextSpreadIndex } = deleteSpreadFromDiary(personalDiary, spreadIndex);
    const saved = await diaryRepository.savePersonalDiary(diary);
    setPersonalDiary(saved);
    setSpreadIndex(nextSpreadIndex);
    await syncIfPublic(saved);
    announceStatus('Spread removed.');
  };

  const handleConfirmVisibility = async (nextVisibility: DiaryVisibility) => {
    const updated = await diaryRepository.updateVisibility(
      personalDiary.id,
      personalDiary.ownerId,
      nextVisibility
    );
    if (updated) {
      setPersonalDiary(updated);
      await refreshWallBooks(moodFilter);
      if (nextVisibility === 'public') {
        try {
          await publishOrUpdatePublicDiary(updated);
          announceStatus('Your diary is now live on the shared 2026 Confession Wall.');
        } catch {
          announceStatus('Saved locally, but could not reach the live wall. Please try again.');
        }
      } else {
        try {
          await unpublishPublicDiary(updated.id);
          announceStatus('Your diary is now Private and removed from the shared wall.');
        } catch {
          announceStatus('Set to Private locally — live removal will retry when online.');
        }
      }
    }
  };

  const inspectablePhotos = useMemo(() => {
    const sp = activeBook.spreads[Math.min(activeBook.spreads.length - 1, spreadIndex)];
    if (!sp) return [];
    const list: { photo: DiarySpread['left']['photos'][number]; pageLabel: string }[] = [];
    sp.left.photos.forEach((photo) =>
      list.push({
        photo,
        pageLabel: `Page ${String(spreadIndex * 2 + 1).padStart(2, '0')} · ${sp.left.date}`,
      })
    );
    sp.right.photos.forEach((photo) =>
      list.push({
        photo,
        pageLabel: `Page ${String(spreadIndex * 2 + 2).padStart(2, '0')} · ${sp.right.date}`,
      })
    );
    return list;
  }, [activeBook, spreadIndex]);

  const handleSelectAmbient = async (soundscape: AmbientSoundscape) => {
    setActiveAmbient(soundscape);
    if (isMuted && soundscape !== 'none') {
      paperAudio.setMuted(false);
      setIsMuted(false);
    }
    paperAudio.setAmbientSoundscape(soundscape);
    if (mode === 'mine') {
      const updated = updateDiaryAtmosphere(personalDiary, { ambientSoundscape: soundscape });
      const saved = await diaryRepository.savePersonalDiary(updated);
      setPersonalDiary(saved);
      await syncIfPublic(saved);
    }
  };

  const handleChangeAmbientVolume = (vol: number) => {
    setAmbientVolume(vol);
    paperAudio.setAmbientVolume(vol);
  };

  const handleApplySoundtrack = async (
    track: DiarySoundtrack | null,
    saveToMyDiary: boolean
  ) => {
    setPlayerDismissedKey(null);
    if (track) {
      setPlaySessionKey(`apply-${Date.now()}`);
    }
    if (saveToMyDiary) {
      const updated = updateDiaryAtmosphere(personalDiary, { soundtrack: track });
      const saved = await diaryRepository.savePersonalDiary(updated);
      setPersonalDiary(saved);
      if (saved.visibility === 'public') {
        await refreshWallBooks(moodFilter);
        await syncIfPublic(saved);
      }
      setDeskSoundtrack(null);
      setSoundtrackPlaying(Boolean(track));
      announceStatus(
        track
          ? `Saved to your diary: ${track.title} (auto-plays for readers)`
          : 'Removed soundtrack from your diary.'
      );
    } else {
      setDeskSoundtrack(track);
      setSoundtrackPlaying(Boolean(track));
      if (track) {
        announceStatus(`Now playing: ${track.title}`);
      }
    }
  };

  const handleToggleResonance = () => {
    const bookId = activeBook.id;
    const isNowResonated = !resonances[bookId];
    const next = { ...resonances, [bookId]: isNowResonated };
    setResonances(next);
    saveDeviceResonances(next);
    if (activeBook.visibility === 'public') {
      void togglePublicDiaryResonance(bookId, isNowResonated ? 1 : -1).catch(() => {
        // ignore offline resonance errors
      });
    }
    if (isNowResonated) {
      announceStatus('Left a quiet acknowledgment on this diary.');
    }
  };

  const handleExportCurrentPagePng = async () => {
    const sp = activeBook.spreads[Math.min(activeBook.spreads.length - 1, spreadIndex)];
    if (!sp) return;
    const side: 'left' | 'right' = isPortrait && mobilePageFocus === 'right' ? 'right' : 'left';
    const page = side === 'left' ? sp.left : sp.right;
    const pageNum = spreadIndex * 2 + (side === 'left' ? 1 : 2);
    const { exportPageAsPngDataUrl } = await import('./three/pageTextureManager');
    const dataUrl = exportPageAsPngDataUrl(page, side, pageNum);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `2026-unspoken-page-${String(pageNum).padStart(2, '0')}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    announceStatus(`Saved page ${String(pageNum).padStart(2, '0')} as an archival PNG.`);
  };

  // Resolve active YouTube soundtrack (personal desk override > active book's saved soundtrack)
  const effectiveSoundtrack: { track: DiarySoundtrack; sourceLabel: string; key: string } | null =
    useMemo(() => {
      if (deskSoundtrack) {
        return {
          track: deskSoundtrack,
          sourceLabel: mode === 'mine' ? 'Your Diary Soundtrack' : 'Listening on Desk',
          key: `desk-${deskSoundtrack.videoId}`,
        };
      }
      if (mode === 'mine' && personalDiary.soundtrack) {
        return {
          track: personalDiary.soundtrack,
          sourceLabel: 'Your Diary Soundtrack',
          key: `mine-${personalDiary.soundtrack.videoId}`,
        };
      }
      if (mode === 'reading' && readingBook?.soundtrack) {
        return {
          track: readingBook.soundtrack,
          sourceLabel: `${readingBook.penName}'s Soundtrack`,
          key: `book-${readingBook.id}-${readingBook.soundtrack.videoId}`,
        };
      }
      return null;
    }, [deskSoundtrack, mode, personalDiary.soundtrack, readingBook]);

  const showMiniPlayer =
    effectiveSoundtrack !== null && playerDismissedKey !== effectiveSoundtrack.key;

  const hasResonated = Boolean(resonances[activeBook.id]);
  const resonanceCount = Math.max(0, activeBook.resonanceBase ?? 0);

  const currentSpread = activeBook.spreads[Math.min(activeBook.spreads.length - 1, spreadIndex)];

  const isAnyModalOpen =
    showPageEditor ||
    showCoverEditor ||
    showVisibilityDialog ||
    showPolaroidInspect ||
    showReaderView ||
    showMusicModal ||
    showQuickTour;

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      data-app-mode={mode}
      data-theme={isDark ? 'dark' : 'light'}
      data-portrait={isPortrait ? 'true' : 'false'}
    >
      {/* Full-Viewport 3D Sunlit Desk & Tactile Book */}
      <main className="w-full h-full">
        <Suspense fallback={<div className="w-full h-full bg-[var(--surface-canvas)]" />}>
          <StudioScene3D
            mode={mode}
            isDark={isDark}
            isPortrait={isPortrait}
            mobilePageFocus={mobilePageFocus}
            wallBooks={wallPagination.pageItems}
            wallPageIndex={wallPagination.currentPage}
            activeBook={activeBook}
            spreadIndex={spreadIndex}
            flipSignal={flipSignal}
            pauseRendering={isAnyModalOpen}
            onFlipComplete={(nextIdx) => setSpreadIndex(nextIdx)}
            onRequestFlip={triggerFlip}
            onSwipeHorizontal={handleSwipeHorizontal}
            onSelectWallBook={handleSelectWallBook}
            onHoverWallBook={setHoveredBook}
          />
        </Suspense>
      </main>

      {/* Minimal 3-Zone Top Navigation Bar */}
      <TopNavBar
        mode={mode}
        onSelectWall={handleSelectWall}
        onSelectMine={handleSelectMine}
        onPrimaryAction={handlePrimaryHeaderAction}
      />

      {/* Quiet Editorial Subtitle Guidance (Desktop top-center) */}
      <div className="fixed top-[62px] sm:top-[68px] left-1/2 -translate-x-1/2 z-10 pointer-events-none flex flex-col items-center gap-1.5 px-4 text-center w-full max-w-xl">
        {mode === 'wall' && wallBooks.length > 0 && (
          <p className="hidden sm:block text-xs text-[var(--ink-muted)]">
            Select any diary on the desk to open its pages
            {wallPagination.totalPages > 1
              ? ` · Page ${wallPagination.currentPage + 1} of ${wallPagination.totalPages}`
              : ''}
            {' · '}
            {wallBooks.length} {wallBooks.length === 1 ? 'public book' : 'public books'}
          </p>
        )}
        {mode === 'reading' && (
          <p className="hidden sm:block text-xs text-[var(--ink-muted)]">
            Click or drag page edges, or use arrow keys to turn spreads
          </p>
        )}
        {mode === 'mine' && (
          <p
            className="hidden sm:block text-xs text-[var(--ink-muted)]"
            data-testid="diary-visibility-status"
          >
            {personalDiary.visibility === 'public'
              ? 'Published to Confession Wall · Visible to guests'
              : 'Private on this device · Hidden from Confession Wall'}
          </p>
        )}
      </div>

      {/* Centered Empty Confession Wall Welcome Card (Mobile-First) */}
      {mode === 'wall' && wallBooks.length === 0 && !showQuickTour && (
        <EmptyWallInvitation
          moodFilter={moodFilter}
          onStartDiary={handleSelectMine}
          onOpenTour={handleOpenTour}
          onResetMoodFilter={() => handleChangeMoodFilter('All')}
        />
      )}

      {/* Unobtrusive Live Status Notice (Anchored cleanly above Bottom Dock) */}
      {statusNotice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[124px] sm:bottom-[84px] left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-2 rounded-2xl surface-float animate-notice-enter text-xs font-medium text-[var(--ink-primary)] whitespace-nowrap max-w-[92vw] truncate"
        >
          {statusNotice}
        </div>
      )}

      {/* Compact Collapsible YouTube Soundtrack Mini-Player */}
      {showMiniPlayer && effectiveSoundtrack && (
        <Suspense fallback={null}>
          <YouTubeMiniPlayer
            track={effectiveSoundtrack.track}
            sourceLabel={effectiveSoundtrack.sourceLabel}
            isPlaying={soundtrackPlaying}
            playSessionKey={playSessionKey}
            onStartPlay={() => {
              setPlaySessionKey(`play-${Date.now()}`);
              setSoundtrackPlaying(true);
            }}
            onOpenSettings={() => openOverlay('music')}
            onDismiss={() => {
              setSoundtrackPlaying(false);
              setDeskSoundtrack(null);
              setPlayerDismissedKey(effectiveSoundtrack.key);
            }}
          />
        </Suspense>
      )}

      {/* Mobile-Prioritized Unified Bottom Control Dock */}
      <BottomControlDock
        mode={mode}
        isPortrait={isPortrait}
        mobilePageFocus={mobilePageFocus}
        onChangeMobilePageFocus={setMobilePageFocus}
        mobileToolsOpen={mobileToolsOpen}
        onChangeMobileToolsOpen={(open) => {
          if (open) {
            openOverlay('mobile-tools');
          } else {
            closeOverlay();
          }
        }}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        isMuted={isMuted}
        onToggleMute={handleToggleMute}
        moodFilter={moodFilter}
        onChangeMoodFilter={handleChangeMoodFilter}
        wallBooks={wallPagination.pageItems}
        wallPageIndex={wallPagination.currentPage}
        wallTotalPages={wallPagination.totalPages}
        wallTotalCount={wallBooks.length}
        onPrevWallPage={handlePrevWallPage}
        onNextWallPage={handleNextWallPage}
        hoveredBook={hoveredBook}
        onSelectWallBook={handleSelectWallBook}
        activeBook={activeBook}
        spreadIndex={spreadIndex}
        onStepPrev={handleStepPrev}
        onStepNext={handleStepNext}
        onOpenPageEditor={() => openOverlay('page-editor')}
        onOpenReaderView={() => openOverlay('reader')}
        onOpenMusicModal={() => openOverlay('music')}
        hasActiveMusicOrAmbient={Boolean(showMiniPlayer || activeAmbient !== 'none')}
        resonanceCount={resonanceCount}
        hasResonated={hasResonated}
        onToggleResonance={handleToggleResonance}
        onExportCurrentPagePng={handleExportCurrentPagePng}
        onInspectPolaroids={() => openOverlay('polaroid')}
        onOpenCoverEditor={() => openOverlay('cover-editor')}
        onAddSpread={handleAddSpread}
        onDeleteSpread={handleDeleteSpread}
        onRequestVisibilityToggle={() => openOverlay('visibility')}
        onOpenTour={handleOpenTour}
      />

      {/* Lazy-Loaded Secondary Modals (zero initial bundle cost) */}
      <Suspense fallback={null}>
        {/* YouTube Music & Ambient Room Soundscape Studio */}
        {showMusicModal && (
          <MusicSoundtrackModal
            mode={mode}
            currentTrack={
              mode === 'mine'
                ? personalDiary.soundtrack ?? deskSoundtrack
                : deskSoundtrack ?? (mode === 'reading' ? readingBook?.soundtrack ?? null : null)
            }
            activeAmbient={activeAmbient}
            ambientVolume={ambientVolume}
            onSelectAmbient={handleSelectAmbient}
            onChangeAmbientVolume={handleChangeAmbientVolume}
            onApplySoundtrack={handleApplySoundtrack}
            onClose={closeOverlay}
          />
        )}

        {/* Clean High-Contrast Archival Reader View */}
        {showReaderView && (mode === 'reading' || mode === 'mine') && (
          <ReaderViewModal
            book={activeBook}
            spreadIndex={spreadIndex}
            onChangeSpread={(nextIdx) => {
              paperAudio.playPageTurn(nextIdx > spreadIndex ? 'next' : 'prev');
              setSpreadIndex(nextIdx);
            }}
            onClose={closeOverlay}
          />
        )}

        {/* Distraction-Free 2D Page Editor (Mobile Bottom Sheet) */}
        {showPageEditor && mode === 'mine' && currentSpread && (
          <PageEditorModal
            spread={currentSpread}
            spreadIndex={spreadIndex}
            initialSide={mobilePageFocus === 'right' ? 'right' : 'left'}
            onClose={closeOverlay}
            onSaveSpread={handleSaveSpread}
          />
        )}

        {/* Cover & Locked Guest Identity Customization */}
        {showCoverEditor && mode === 'mine' && guest && (
          <CoverCustomizeModal
            book={personalDiary}
            guest={guest}
            onClose={closeOverlay}
            onSave={handleSaveCover}
          />
        )}

        {/* Explicit Public vs Private Confirmation Dialog */}
        {showVisibilityDialog && mode === 'mine' && (
          <VisibilityDialog
            currentVisibility={personalDiary.visibility}
            bookTitle={personalDiary.title}
            penName={personalDiary.penName}
            onClose={closeOverlay}
            onConfirm={handleConfirmVisibility}
          />
        )}

        {/* Attached Polaroid Inspection Overlay */}
        {showPolaroidInspect && inspectablePhotos.length > 0 && (
          <PolaroidInspectModal
            photos={inspectablePhotos}
            onClose={closeOverlay}
          />
        )}

        {/* Interactive Mobile-First Quick Tour */}
        {showQuickTour && (
          <QuickTourModal
            onClose={handleCloseTour}
            onStartDiary={handleStartDiaryFromTour}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
