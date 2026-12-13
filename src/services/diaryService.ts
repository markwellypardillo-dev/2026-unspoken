import type {
  AmbientSoundscape,
  CoverMaterial,
  DiaryBook,
  DiaryPage,
  DiarySoundtrack,
  DiarySpread,
  DiaryVisibility,
  GuestIdentity,
  MoodTag,
} from '../types/diary';
import { sanitizePlainText } from '../utils/imageSanitizer';
import { buildSafeYouTubeEmbedUrl } from '../utils/youtubeParser';

const LS_DIARIES_KEY = 'unspoken2026_user_diaries_v1';
const LS_RESONANCE_KEY = 'unspoken2026_resonances_v1';
const ALLOWED_SOUNDSCAPES = new Set<AmbientSoundscape>(['none', 'rain', 'fireplace', 'vinyl']);

export interface IDiaryRepository {
  getOrCreatePersonalDiary(guest: GuestIdentity): Promise<DiaryBook>;
  savePersonalDiary(diary: DiaryBook): Promise<DiaryBook>;
  listPublicWallDiaries(moodFilter?: MoodTag | 'All'): Promise<DiaryBook[]>;
  updateVisibility(
    diaryId: string,
    ownerId: string,
    visibility: DiaryVisibility
  ): Promise<DiaryBook | null>;
}

export function createBlankPage(
  index: number,
  mood: MoodTag = 'Quiet Hope',
  heading = ''
): DiaryPage {
  const today = new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
  return {
    id: `page-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
    heading,
    body: '',
    date: today,
    mood,
    paperStyle: 'ruled',
    photos: [],
  };
}

export function createBlankSpread(mood: MoodTag = 'Quiet Hope', spreadNumber = 1): DiarySpread {
  return {
    id: `spread-${Date.now()}-${spreadNumber}-${Math.random().toString(36).slice(2, 6)}`,
    left: createBlankPage(
      spreadNumber * 2 - 1,
      mood,
      spreadNumber === 1 ? 'A Quiet Confession' : ''
    ),
    right: createBlankPage(spreadNumber * 2, mood, ''),
  };
}

export function createDefaultPersonalDiary(guest: GuestIdentity): DiaryBook {
  const now = new Date().toISOString();
  const initialSpread = createBlankSpread('Quiet Hope', 1);
  initialSpread.left.heading = 'What I Carried Through 2026';
  initialSpread.left.date = 'December 2026';
  initialSpread.left.body =
    'Write the things you never quite said out loud this year. Keep these pages strictly private on your device, or place your book on the public confession wall whenever you feel ready.';
  initialSpread.right.heading = 'Notes for Next Year';
  initialSpread.right.date = 'December 2026';
  initialSpread.right.body =
    'Tap "Edit Page" to write your own reflection, choose ruled or blank archival paper, or tape a sanitized photograph onto this spread.';

  return {
    id: `diary-${guest.guestId}`,
    ownerId: guest.guestId,
    penName: guest.penName || 'Anonymous',
    title: 'My 2026 Unspoken',
    subtitle: 'Personal reflections from a quiet year',
    coverMaterial: 'leather',
    coverColor: '#5A3A2B',
    foilColor: '#E5D2B4',
    primaryMood: 'Quiet Hope',
    visibility: 'private',
    isSeeded: false,
    spreads: [initialSpread],
    createdAt: now,
    updatedAt: now,
  };
}

export function sanitizeDiaryPage(page: DiaryPage): DiaryPage {
  return {
    ...page,
    heading: sanitizePlainText(page.heading, { maxLength: 72 }),
    body: sanitizePlainText(page.body, { maxLength: 1800, multiline: true }),
    date: sanitizePlainText(page.date, { maxLength: 36 }) || '2026',
    photos: (page.photos || []).slice(0, 2).map((photo) => ({
      ...photo,
      caption: sanitizePlainText(photo.caption, { maxLength: 64 }),
      x: Math.max(0.18, Math.min(0.82, Number.isFinite(photo.x) ? photo.x : 0.5)),
      y: Math.max(0.24, Math.min(0.78, Number.isFinite(photo.y) ? photo.y : 0.68)),
      rotation: Math.max(-12, Math.min(12, Number.isFinite(photo.rotation) ? photo.rotation : 0)),
    })),
  };
}

export function sanitizeDiarySoundtrack(
  track: DiarySoundtrack | null | undefined
): DiarySoundtrack | null {
  if (!track || typeof track.videoId !== 'string') return null;
  const trimmedId = track.videoId.trim();
  if (!buildSafeYouTubeEmbedUrl(trimmedId)) return null;
  const startSeconds = Math.max(
    0,
    Math.min(43200, Math.floor(Number.isFinite(track.startSeconds) ? track.startSeconds : 0))
  );
  return {
    videoId: trimmedId,
    title: sanitizePlainText(track.title || '', { maxLength: 80 }) || 'Diary Soundtrack',
    startSeconds,
  };
}

export function sanitizeDiaryBook(diary: DiaryBook): DiaryBook {
  const cleanSpreads: DiarySpread[] = (
    diary.spreads.length > 0 ? diary.spreads : [createBlankSpread()]
  ).map((spread) => ({
    id: spread.id,
    left: sanitizeDiaryPage(spread.left),
    right: sanitizeDiaryPage(spread.right),
  }));

  const safeAmbient: AmbientSoundscape =
    diary.ambientSoundscape && ALLOWED_SOUNDSCAPES.has(diary.ambientSoundscape)
      ? diary.ambientSoundscape
      : 'none';

  return {
    ...diary,
    penName: sanitizePlainText(diary.penName, { maxLength: 36 }) || 'Anonymous',
    title: sanitizePlainText(diary.title, { maxLength: 56 }) || 'Untitled 2026 Diary',
    subtitle: sanitizePlainText(diary.subtitle, { maxLength: 96 }),
    soundtrack: sanitizeDiarySoundtrack(diary.soundtrack),
    ambientSoundscape: safeAmbient,
    spreads: cleanSpreads,
    updatedAt: new Date().toISOString(),
  };
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class LocalDiaryRepository implements IDiaryRepository {
  private storage: StorageLike;
  private memoryFallback = new Map<string, string>();

  constructor(storage?: StorageLike) {
    if (storage) {
      this.storage = storage;
    } else if (typeof localStorage !== 'undefined') {
      this.storage = localStorage;
    } else {
      this.storage = {
        getItem: (k) => this.memoryFallback.get(k) ?? null,
        setItem: (k, v) => {
          this.memoryFallback.set(k, v);
        },
      };
    }
  }

  private readAllUserDiaries(): Record<string, DiaryBook> {
    try {
      const raw = this.storage.getItem(LS_DIARIES_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, DiaryBook>;
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  private writeAllUserDiaries(map: Record<string, DiaryBook>): void {
    try {
      this.storage.setItem(LS_DIARIES_KEY, JSON.stringify(map));
    } catch {
      // Handle storage quota safely
    }
  }

  public async getOrCreatePersonalDiary(guest: GuestIdentity): Promise<DiaryBook> {
    const all = this.readAllUserDiaries();
    const existing = Object.values(all).find((d) => d.ownerId === guest.guestId);
    if (existing) {
      if (existing.penName !== guest.penName) {
        const synced = { ...existing, penName: guest.penName };
        all[synced.id] = synced;
        this.writeAllUserDiaries(all);
        return synced;
      }
      return existing;
    }

    const created = createDefaultPersonalDiary(guest);
    all[created.id] = created;
    this.writeAllUserDiaries(all);
    return created;
  }

  public async savePersonalDiary(diary: DiaryBook): Promise<DiaryBook> {
    const clean = sanitizeDiaryBook(diary);
    const all = this.readAllUserDiaries();
    all[clean.id] = clean;
    this.writeAllUserDiaries(all);
    return clean;
  }

  public async updateVisibility(
    diaryId: string,
    ownerId: string,
    visibility: DiaryVisibility
  ): Promise<DiaryBook | null> {
    const all = this.readAllUserDiaries();
    const target = all[diaryId];
    if (!target || target.ownerId !== ownerId) {
      return null;
    }
    const updated: DiaryBook = {
      ...target,
      visibility,
      updatedAt: new Date().toISOString(),
    };
    all[diaryId] = updated;
    this.writeAllUserDiaries(all);
    return updated;
  }

  public async listPublicWallDiaries(moodFilter: MoodTag | 'All' = 'All'): Promise<DiaryBook[]> {
    const allUser = Object.values(this.readAllUserDiaries()).filter(
      (d) => d.visibility === 'public'
    );

    if (!moodFilter || moodFilter === 'All') {
      return allUser;
    }

    return allUser.filter(
      (book) =>
        book.primaryMood === moodFilter ||
        book.spreads.some((sp) => sp.left.mood === moodFilter || sp.right.mood === moodFilter)
    );
  }
}

export function updateDiaryCover(
  diary: DiaryBook,
  patch: Partial<{
    title: string;
    subtitle: string;
    penName: string;
    coverMaterial: CoverMaterial;
    coverColor: string;
    foilColor: string;
    primaryMood: MoodTag;
    soundtrack: DiarySoundtrack | null;
  }>
): DiaryBook {
  return sanitizeDiaryBook({
    ...diary,
    ...patch,
  });
}

export function addSpreadToDiary(diary: DiaryBook): { diary: DiaryBook; newSpreadIndex: number } {
  const nextSpread = createBlankSpread(diary.primaryMood, diary.spreads.length + 1);
  const updated: DiaryBook = {
    ...diary,
    spreads: [...diary.spreads, nextSpread],
    updatedAt: new Date().toISOString(),
  };
  return { diary: updated, newSpreadIndex: updated.spreads.length - 1 };
}

export function deleteSpreadFromDiary(
  diary: DiaryBook,
  spreadIndex: number
): { diary: DiaryBook; nextSpreadIndex: number } {
  if (diary.spreads.length <= 1) {
    return { diary, nextSpreadIndex: 0 };
  }
  const nextSpreads = diary.spreads.filter((_, idx) => idx !== spreadIndex);
  const nextIndex = Math.max(0, Math.min(spreadIndex, nextSpreads.length - 1));
  return {
    diary: {
      ...diary,
      spreads: nextSpreads,
      updatedAt: new Date().toISOString(),
    },
    nextSpreadIndex: nextIndex,
  };
}

export function updateDiaryAtmosphere(
  diary: DiaryBook,
  patch: {
    soundtrack?: DiarySoundtrack | null;
    ambientSoundscape?: AmbientSoundscape;
  }
): DiaryBook {
  return sanitizeDiaryBook({
    ...diary,
    ...(patch.soundtrack !== undefined ? { soundtrack: patch.soundtrack } : {}),
    ...(patch.ambientSoundscape !== undefined ? { ambientSoundscape: patch.ambientSoundscape } : {}),
  });
}

export function readDeviceResonances(): Record<string, boolean> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LS_RESONANCE_KEY) : null;
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveDeviceResonances(map: Record<string, boolean>): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_RESONANCE_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore storage errors
  }
}

export const diaryRepository: IDiaryRepository = new LocalDiaryRepository();
