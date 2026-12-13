import type { GuestIdentity } from '../types/diary';
import { sanitizePlainText } from '../utils/imageSanitizer';

const LS_GUEST_KEY = 'unspoken2026_guest_identity_v1';
const IDB_NAME = 'unspoken2026_vault';
const IDB_STORE = 'identity';
const IDB_RECORD_KEY = 'device_guest_lock';

export function computeDeterministicHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);

  const partA = (h1 >>> 0).toString(16).padStart(8, '0');
  const partB = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${partA}${partB}`;
}

export function collectDeviceEntropy(): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'ssr-fallback-device-entropy';
  }

  const traits: string[] = [];

  try {
    traits.push(`tz:${Intl.DateTimeFormat().resolvedOptions().timeZone || 'utc'}`);
    traits.push(`lang:${navigator.language || 'en'}`);
    traits.push(`plat:${navigator.platform || 'web'}`);
    traits.push(`cores:${navigator.hardwareConcurrency || 0}`);
    traits.push(`scr:${screen.width}x${screen.height}x${screen.colorDepth}`);
    traits.push(`dpr:${Math.round((window.devicePixelRatio || 1) * 100)}`);
  } catch {
    traits.push('env:restricted');
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 40;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#F4F1EC';
      ctx.fillRect(0, 0, 180, 40);
      ctx.font = '14px Georgia, serif';
      ctx.fillStyle = '#24201C';
      ctx.fillText('2026-unspoken-archival', 8, 24);
      ctx.beginPath();
      ctx.arc(154, 20, 10, 0, Math.PI * 1.65);
      ctx.strokeStyle = '#8B4A38';
      ctx.lineWidth = 2;
      ctx.stroke();
      traits.push(`c2d:${computeDeterministicHash(canvas.toDataURL())}`);
    }
  } catch {
    traits.push('c2d:none');
  }

  try {
    const glCanvas = document.createElement('canvas');
    const gl = glCanvas.getContext('webgl2') || glCanvas.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
        : String(gl.getParameter(gl.RENDERER));
      const vendor = dbg
        ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL))
        : String(gl.getParameter(gl.VENDOR));
      traits.push(`gl:${computeDeterministicHash(`${vendor}|${renderer}`)}`);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    traits.push('gl:none');
  }

  return traits.join('|');
}

async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const data = new TextEncoder().encode(text);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 24);
    }
  } catch {
    // fallback below
  }
  return (
    computeDeterministicHash(text) +
    computeDeterministicHash(text.split('').reverse().join('')).slice(0, 8)
  );
}

function openIdentityDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readFromIdb(): Promise<GuestIdentity | null> {
  const db = await openIdentityDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_RECORD_KEY);
      req.onsuccess = () => {
        const val = req.result as GuestIdentity | undefined;
        resolve(val && val.guestId ? val : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeToIdb(identity: GuestIdentity): Promise<void> {
  const db = await openIdentityDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(identity, IDB_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function readFromLocalStorage(): GuestIdentity | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(LS_GUEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestIdentity;
    if (parsed && typeof parsed.guestId === 'string' && parsed.guestId.startsWith('guest-')) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function writeToLocalStorage(identity: GuestIdentity): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(LS_GUEST_KEY, JSON.stringify(identity));
  } catch {
    // ignore
  }
}

export async function resolveDeviceGuestIdentity(): Promise<GuestIdentity> {
  const [idbRecord, lsRecord] = await Promise.all([
    readFromIdb(),
    Promise.resolve(readFromLocalStorage()),
  ]);

  if (idbRecord && lsRecord) {
    if (idbRecord.guestId !== lsRecord.guestId || idbRecord.penName !== lsRecord.penName) {
      const merged: GuestIdentity = {
        ...idbRecord,
        penName: lsRecord.penName || idbRecord.penName || 'Anonymous',
      };
      writeToLocalStorage(merged);
      await writeToIdb(merged);
      return merged;
    }
    return idbRecord;
  }

  if (idbRecord && !lsRecord) {
    writeToLocalStorage(idbRecord);
    return idbRecord;
  }

  if (!idbRecord && lsRecord) {
    await writeToIdb(lsRecord);
    return lsRecord;
  }

  const entropy = collectDeviceEntropy();
  const fingerprintHash = await sha256Hex(entropy);
  const identity: GuestIdentity = {
    guestId: `guest-${fingerprintHash.slice(0, 14)}`,
    fingerprintHash,
    penName: 'Anonymous',
    createdAt: new Date().toISOString(),
  };

  writeToLocalStorage(identity);
  await writeToIdb(identity);
  return identity;
}

export async function updateGuestPenName(
  current: GuestIdentity,
  nextPenName: string
): Promise<GuestIdentity> {
  const cleanName = sanitizePlainText(nextPenName, { maxLength: 36 }) || 'Anonymous';
  const updated: GuestIdentity = {
    ...current,
    penName: cleanName,
  };
  writeToLocalStorage(updated);
  await writeToIdb(updated);
  return updated;
}
