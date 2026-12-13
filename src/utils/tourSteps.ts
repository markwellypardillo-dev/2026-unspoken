export type TourVisualId =
  | 'sanctuary'
  | 'book-physics'
  | 'writing-polaroids'
  | 'cover-music'
  | 'privacy-wall'
  | 'atmosphere';

export interface TourStep {
  id: string;
  chapter: string;
  title: string;
  summary: string;
  highlights: [string, string];
  visual: TourVisualId;
}

export interface TourStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const LS_TOUR_SEEN_KEY = 'unspoken2026_quick_tour_seen_v1';

/**
 * Complete mobile-first Quick Tour introducing what 2026 Unspoken is all about
 * and walking guests through every core feature.
 */
export const QUICK_TOUR_STEPS: readonly TourStep[] = [
  {
    id: 'about',
    chapter: '01',
    title: 'A quiet 3D sanctuary for 2026',
    summary:
      '2026 Unspoken is a free, tactile confession wall and personal hardcover diary. Write down the feelings, gratitude, or unsent letters you never said out loud—with no sign-ups, feeds, or noise.',
    highlights: [
      'Keep your 2026 diary strictly private on your device, or place it on the public desk.',
      'Designed first for phones—everything sits comfortably within thumb reach.',
    ],
    visual: 'sanctuary',
  },
  {
    id: 'reading-physics',
    chapter: '02',
    title: 'Curved pages & a living silk bookmark',
    summary:
      'Every book turns with realistic curved paper physics and gentle paper-rustle sound. A woven silk ribbon automatically rests on the last page you wrote so you always pick up right where you left off.',
    highlights: [
      'Swipe left or right to flip pages, or switch between Left, Right, and Spread views on mobile.',
      'Tap the Reader icon anytime for crisp, distraction-free high-contrast text.',
    ],
    visual: 'book-physics',
  },
  {
    id: 'writing-photos',
    chapter: '03',
    title: 'Write spreads & tape Polaroid memories',
    summary:
      'Open My Diary and tap Edit Page to write freely on ruled or blank archival paper. Add as many spreads as your year needs, attach sanitized Polaroid photos with captions, and save any page as a keepsake image.',
    highlights: [
      'Uploaded photos are automatically cleaned and stripped of personal metadata before saving.',
      'Download any diary page as a crisp archival PNG keepsake with one tap.',
    ],
    visual: 'writing-polaroids',
  },
  {
    id: 'cover-soundtrack',
    chapter: '04',
    title: 'Bind your cover & set your diary song',
    summary:
      'Craft a book that feels unmistakably yours—choose pebbled leather, woven linen, or matte kraft board, foil color, and pen name. Paste any YouTube music link so your chosen song plays automatically when someone opens your diary.',
    highlights: [
      'Layer cozy rain, fireplace, or warm vinyl ambience alongside your YouTube soundtrack.',
      'Visitors hear your diary song the moment they lift your cover off the desk.',
    ],
    visual: 'cover-music',
  },
  {
    id: 'privacy-wall',
    chapter: '05',
    title: 'Private by default, public only when ready',
    summary:
      'Your personal diary begins completely private and stored only on your device. Whenever you feel ready to share, switch visibility to Public to place your book on the Confession Wall—kept smooth at 6 books per shelf page.',
    highlights: [
      'Filter the Confession Wall by 2026 mood: Grateful, Letting Go, Heartbreak, Quiet Hope, Growth, or Unsent.',
      'Leave a quiet "I felt this" resonance on any public diary that stays with you.',
    ],
    visual: 'privacy-wall',
  },
  {
    id: 'atmosphere-begin',
    chapter: '06',
    title: 'Sunlit oak or midnight study lamp',
    summary:
      'Switch effortlessly between golden sunlit white oak and warm smoked-walnut evening mode with swaying dappled light. Your blank 2026 hardcover is already waiting on the desk.',
    highlights: [
      'Replay this Quick Tour anytime from the compass button in the bottom bar.',
      'Tap Start My Diary below to open your first spread right now.',
    ],
    visual: 'atmosphere',
  },
];

export function clampTourStep(index: number, totalSteps = QUICK_TOUR_STEPS.length): number {
  if (totalSteps <= 0) return 0;
  return Math.max(0, Math.min(totalSteps - 1, Math.floor(index)));
}

export function getNextTourStep(current: number, totalSteps = QUICK_TOUR_STEPS.length): number {
  return clampTourStep(current + 1, totalSteps);
}

export function getPrevTourStep(current: number, totalSteps = QUICK_TOUR_STEPS.length): number {
  return clampTourStep(current - 1, totalSteps);
}

export function getTourProgressPercent(
  current: number,
  totalSteps = QUICK_TOUR_STEPS.length
): number {
  if (totalSteps <= 0) return 0;
  const clamped = clampTourStep(current, totalSteps);
  return Math.round(((clamped + 1) / totalSteps) * 100);
}

export function hasSeenQuickTour(storage?: TourStorageLike): boolean {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    return store?.getItem(LS_TOUR_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markQuickTourSeen(storage?: TourStorageLike): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
    store?.setItem(LS_TOUR_SEEN_KEY, '1');
  } catch {
    // ignore storage quota errors
  }
}
