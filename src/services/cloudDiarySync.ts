import {
  collection,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';
import type { AmbientSoundscape, CoverMaterial, DiaryBook, DiarySoundtrack, MoodTag } from '../types/diary';
import { sanitizeDiaryBook } from './diaryService';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from './firebase';

const PUBLIC_DIARIES_COLLECTION = 'publicDiaries';
const DIARY_SECRETS_COLLECTION = 'diarySecrets';
const LS_DEVICE_SECRET_KEY = 'unspoken2026_device_write_secret_v1';
const MAX_FIRESTORE_DOC_BYTES = 880_000; // safely below Firestore's 1 MiB document limit

const ALLOWED_MATERIALS = new Set<CoverMaterial>(['leather', 'linen', 'kraft']);
const ALLOWED_MOODS = new Set<MoodTag>([
  'Grateful',
  'Letting Go',
  'Heartbreak',
  'Quiet Hope',
  'Growth',
  'Unsent',
]);
const ALLOWED_AMBIENTS = new Set<AmbientSoundscape>(['none', 'rain', 'fireplace', 'vinyl']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{4,64}$/;

export function generateWriteSecret(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const bytes = new Uint8Array(36);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export function getOrCreateDeviceWriteSecret(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(LS_DEVICE_SECRET_KEY);
      if (existing && /^[a-zA-Z0-9_-]{24,128}$/.test(existing)) {
        return existing;
      }
      const created = generateWriteSecret();
      localStorage.setItem(LS_DEVICE_SECRET_KEY, created);
      return created;
    }
  } catch {
    // ignore storage errors
  }
  return generateWriteSecret();
}

export function buildMonotonicProof(secret: string, nonce: number): string {
  return `${secret}_${nonce}`;
}

const LS_LAST_NONCE_KEY = 'unspoken2026_device_last_nonce_v1';

function nextMonotonicNonce(): number {
  const now = Math.max(1, Date.now());
  try {
    if (typeof localStorage !== 'undefined') {
      const prev = Number(localStorage.getItem(LS_LAST_NONCE_KEY) || '0');
      const next = Number.isFinite(prev) && prev >= now ? prev + 1 : now;
      localStorage.setItem(LS_LAST_NONCE_KEY, String(next));
      return next;
    }
  } catch {
    // ignore storage errors
  }
  return now;
}

export interface SerializedPublicDiaryFields {
  id: string;
  ownerId: string;
  penName: string;
  title: string;
  subtitle: string;
  coverMaterial: CoverMaterial;
  coverColor: string;
  foilColor: string;
  primaryMood: MoodTag;
  visibility: 'public';
  ambientSoundscape: AmbientSoundscape;
  soundtrack: DiarySoundtrack | null;
  spreads: DiaryBook['spreads'];
}

/**
 * Pure serializer ensuring every outgoing Firestore payload matches firebase-blueprint.json
 * and firestore.rules verbatim (exact keys, bounded spreads <= 12, valid hex/enums, < 900KB).
 */
export function buildPublicDiaryFirestoreFields(diary: DiaryBook): SerializedPublicDiaryFields {
  const clean = sanitizeDiaryBook(diary);
  const safeId = SAFE_ID_RE.test(clean.id) ? clean.id : `diary-${clean.ownerId}`.slice(0, 64);
  const safeOwnerId = SAFE_ID_RE.test(clean.ownerId) ? clean.ownerId : 'guest-anonymous';

  const safeMaterial: CoverMaterial = ALLOWED_MATERIALS.has(clean.coverMaterial)
    ? clean.coverMaterial
    : 'leather';
  const safeMood: MoodTag = ALLOWED_MOODS.has(clean.primaryMood) ? clean.primaryMood : 'Quiet Hope';
  const safeAmbient: AmbientSoundscape =
    clean.ambientSoundscape && ALLOWED_AMBIENTS.has(clean.ambientSoundscape)
      ? clean.ambientSoundscape
      : 'none';
  const safeCoverColor = HEX_COLOR_RE.test(clean.coverColor) ? clean.coverColor : '#5A3A2B';
  const safeFoilColor = HEX_COLOR_RE.test(clean.foilColor) ? clean.foilColor : '#E5D2B4';

  const boundedSpreads = clean.spreads.slice(0, 12).map((sp, idx) => ({
    id: (sp.id || `spread-${idx + 1}`).slice(0, 64),
    left: {
      ...sp.left,
      id: (sp.left.id || `page-${idx * 2 + 1}`).slice(0, 64),
    },
    right: {
      ...sp.right,
      id: (sp.right.id || `page-${idx * 2 + 2}`).slice(0, 64),
    },
  }));

  const payload: SerializedPublicDiaryFields = {
    id: safeId,
    ownerId: safeOwnerId,
    penName: clean.penName.slice(0, 36) || 'Anonymous',
    title: clean.title.slice(0, 56) || 'Untitled 2026 Diary',
    subtitle: (clean.subtitle || '').slice(0, 96),
    coverMaterial: safeMaterial,
    coverColor: safeCoverColor,
    foilColor: safeFoilColor,
    primaryMood: safeMood,
    visibility: 'public',
    ambientSoundscape: safeAmbient,
    soundtrack: clean.soundtrack
      ? {
          videoId: clean.soundtrack.videoId,
          title: clean.soundtrack.title.slice(0, 80) || 'Diary Soundtrack',
          startSeconds: Math.max(0, Math.min(43200, Math.floor(clean.soundtrack.startSeconds || 0))),
        }
      : null,
    spreads: boundedSpreads,
  };

  // Safety guard: keep total serialized document strictly under Firestore's 1 MiB limit
  const serializedLen = JSON.stringify(payload).length;
  if (serializedLen > MAX_FIRESTORE_DOC_BYTES) {
    // Gracefully strip excess Polaroids from oldest spreads first if user uploaded many large photos
    for (let i = payload.spreads.length - 1; i >= 0; i--) {
      if (JSON.stringify(payload).length <= MAX_FIRESTORE_DOC_BYTES) break;
      payload.spreads[i].right.photos = payload.spreads[i].right.photos.slice(0, 1);
      if (JSON.stringify(payload).length <= MAX_FIRESTORE_DOC_BYTES) break;
      payload.spreads[i].left.photos = payload.spreads[i].left.photos.slice(0, 1);
    }
    if (JSON.stringify(payload).length > MAX_FIRESTORE_DOC_BYTES) {
      for (let i = payload.spreads.length - 1; i >= 0; i--) {
        if (JSON.stringify(payload).length <= MAX_FIRESTORE_DOC_BYTES) break;
        payload.spreads[i].right.photos = [];
        payload.spreads[i].left.photos = [];
      }
    }
  }

  return payload;
}

function timestampToIso(val: unknown): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) return val;
  return new Date().toISOString();
}

export function mapFirestoreDocToDiaryBook(docId: string, data: DocumentData): DiaryBook {
  const resonanceCount =
    typeof data.resonanceCount === 'number' && Number.isFinite(data.resonanceCount)
      ? Math.max(0, Math.floor(data.resonanceCount))
      : 0;

  return {
    id: typeof data.id === 'string' ? data.id : docId,
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : 'guest-unknown',
    penName: typeof data.penName === 'string' ? data.penName : 'Anonymous',
    title: typeof data.title === 'string' ? data.title : 'Untitled 2026 Diary',
    subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
    coverMaterial: ALLOWED_MATERIALS.has(data.coverMaterial) ? data.coverMaterial : 'leather',
    coverColor: typeof data.coverColor === 'string' ? data.coverColor : '#5A3A2B',
    foilColor: typeof data.foilColor === 'string' ? data.foilColor : '#E5D2B4',
    primaryMood: ALLOWED_MOODS.has(data.primaryMood) ? data.primaryMood : 'Quiet Hope',
    visibility: 'public',
    isSeeded: false,
    soundtrack: data.soundtrack ?? null,
    ambientSoundscape: ALLOWED_AMBIENTS.has(data.ambientSoundscape)
      ? data.ambientSoundscape
      : 'none',
    resonanceBase: resonanceCount,
    spreads: Array.isArray(data.spreads) && data.spreads.length > 0 ? data.spreads : [],
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

/**
 * Real-time subscription to the live shared 2026 Confession Wall.
 * Automatically receives newly published, edited, and unpublished books across all visitors.
 */
export function subscribeToPublicWallDiaries(
  onUpdate: (books: DiaryBook[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!isFirebaseConfigured) {
    return () => {};
  }

  const wallQuery = query(
    collection(db, PUBLIC_DIARIES_COLLECTION),
    where('visibility', '==', 'public'),
    limit(60)
  );

  return onSnapshot(
    wallQuery,
    (snapshot) => {
      const books = snapshot.docs
        .map((snap) => mapFirestoreDocToDiaryBook(snap.id, snap.data()))
        .filter((b) => b.spreads.length > 0)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      onUpdate(books);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, PUBLIC_DIARIES_COLLECTION);
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

/**
 * Atomically publishes or updates the user's public diary in Firestore with monotonic secret proof.
 */
export async function publishOrUpdatePublicDiary(diary: DiaryBook): Promise<void> {
  if (!isFirebaseConfigured) return;

  const fields = buildPublicDiaryFirestoreFields(diary);
  const publicRef = doc(db, PUBLIC_DIARIES_COLLECTION, fields.id);
  const secretRef = doc(db, DIARY_SECRETS_COLLECTION, fields.id);
  const secret = getOrCreateDeviceWriteSecret();
  const nextNonce = nextMonotonicNonce();
  const nextProof = buildMonotonicProof(secret, nextNonce);

  let alreadyPublished = false;
  try {
    const existingSnap = await getDoc(publicRef);
    alreadyPublished = existingSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${PUBLIC_DIARIES_COLLECTION}/${fields.id}`);
  }

  if (alreadyPublished) {
    // Update existing published diary atomically with fresh monotonic proof
    try {
      const batch = writeBatch(db);
      batch.update(secretRef, {
        nonce: nextNonce,
        proof: nextProof,
        updatedAt: serverTimestamp(),
      });
      batch.update(publicRef, {
        penName: fields.penName,
        title: fields.title,
        subtitle: fields.subtitle,
        coverMaterial: fields.coverMaterial,
        coverColor: fields.coverColor,
        foilColor: fields.foilColor,
        primaryMood: fields.primaryMood,
        ambientSoundscape: fields.ambientSoundscape,
        soundtrack: fields.soundtrack,
        spreads: fields.spreads,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${PUBLIC_DIARIES_COLLECTION}/${fields.id}`);
    }
  }

  // First-time publish: create both /diarySecrets/{id} and /publicDiaries/{id} atomically
  try {
    const batch = writeBatch(db);
    batch.set(secretRef, {
      ownerId: fields.ownerId,
      secret,
      nonce: 0,
      proof: buildMonotonicProof(secret, 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(publicRef, {
      ...fields,
      resonanceCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return;
  } catch (firstErr) {
    // If the user previously published, unpublished, and is now re-publishing, /diarySecrets/{id} already exists:
    // prove ownership via update on /diarySecrets/{id} and create /publicDiaries/{id} atomically!
    try {
      const republishBatch = writeBatch(db);
      republishBatch.update(secretRef, {
        nonce: nextNonce,
        proof: nextProof,
        updatedAt: serverTimestamp(),
      });
      republishBatch.set(publicRef, {
        ...fields,
        resonanceCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await republishBatch.commit();
    } catch {
      handleFirestoreError(
        firstErr,
        OperationType.CREATE,
        `${PUBLIC_DIARIES_COLLECTION}/${fields.id}`
      );
    }
  }
}

/**
 * Atomically deletes the user's public diary from the shared Confession Wall when switched back to Private.
 */
export async function unpublishPublicDiary(diaryId: string): Promise<void> {
  if (!isFirebaseConfigured || !SAFE_ID_RE.test(diaryId)) return;

  const publicRef = doc(db, PUBLIC_DIARIES_COLLECTION, diaryId);
  const secretRef = doc(db, DIARY_SECRETS_COLLECTION, diaryId);
  const secret = getOrCreateDeviceWriteSecret();
  const nextNonce = nextMonotonicNonce();
  const nextProof = buildMonotonicProof(secret, nextNonce);

  try {
    const snap = await getDoc(publicRef);
    if (!snap.exists()) return;

    const batch = writeBatch(db);
    batch.update(secretRef, {
      nonce: nextNonce,
      proof: nextProof,
      updatedAt: serverTimestamp(),
    });
    batch.delete(publicRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${PUBLIC_DIARIES_COLLECTION}/${diaryId}`);
  }
}

/**
 * Increments or decrements the live anonymous resonance counter on a public diary.
 */
export async function togglePublicDiaryResonance(
  diaryId: string,
  delta: 1 | -1
): Promise<void> {
  if (!isFirebaseConfigured || !SAFE_ID_RE.test(diaryId)) return;
  const publicRef = doc(db, PUBLIC_DIARIES_COLLECTION, diaryId);
  try {
    await updateDoc(publicRef, {
      resonanceCount: increment(delta),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${PUBLIC_DIARIES_COLLECTION}/${diaryId}`);
  }
}
