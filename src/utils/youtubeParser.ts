export interface ParsedYouTubeLink {
  videoId: string;
  startSeconds: number;
  canonicalWatchUrl: string;
  embedUrl: string;
}

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const MAX_START_SECONDS = 43200; // 12 hours safety cap

/**
 * Parses YouTube timestamp strings like "90", "1m30s", "1h2m10s", or "1:30" into safe integer seconds.
 */
export function parseTimestampToSeconds(raw: string | null | undefined): number {
  if (!raw) return 0;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return 0;

  // Pure numeric seconds
  if (/^\d+$/.test(trimmed)) {
    const val = Number.parseInt(trimmed, 10);
    return Number.isFinite(val) ? Math.max(0, Math.min(MAX_START_SECONDS, val)) : 0;
  }

  // mm:ss or hh:mm:ss format
  if (/^\d{1,2}(:\d{1,2}){1,2}$/.test(trimmed)) {
    const parts = trimmed.split(':').map((p) => Number.parseInt(p, 10));
    let total = 0;
    for (const part of parts) {
      total = total * 60 + part;
    }
    return Math.max(0, Math.min(MAX_START_SECONDS, total));
  }

  // YouTube duration notation like 1h2m30s or 2m15s or 45s
  const match = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (match && (match[1] || match[2] || match[3])) {
    const hours = match[1] ? Number.parseInt(match[1], 10) : 0;
    const mins = match[2] ? Number.parseInt(match[2], 10) : 0;
    const secs = match[3] ? Number.parseInt(match[3], 10) : 0;
    const total = hours * 3600 + mins * 60 + secs;
    return Math.max(0, Math.min(MAX_START_SECONDS, total));
  }

  return 0;
}

export function formatSecondsToTimestamp(seconds: number): string {
  const safe = Math.max(0, Math.min(MAX_START_SECONDS, Math.floor(seconds || 0)));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Builds a privacy-enhanced, strictly validated youtube-nocookie embed URL
 * directly from an allowlisted 11-character video ID.
 */
export function buildSafeYouTubeEmbedUrl(
  videoId: string,
  options: { autoplay?: boolean; startSeconds?: number; loop?: boolean } = {}
): string | null {
  if (!VIDEO_ID_REGEX.test(videoId)) return null;
  const start = Math.max(0, Math.min(MAX_START_SECONDS, Math.floor(options.startSeconds ?? 0)));
  const params = new URLSearchParams({
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    autoplay: options.autoplay ? '1' : '0',
  });
  if (start > 0) {
    params.set('start', String(start));
  }
  if (options.loop) {
    params.set('loop', '1');
    params.set('playlist', videoId);
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`;
}

/**
 * Strictly validates and extracts a YouTube video ID from user-pasted text.
 * Rejects javascript:, data:, non-YouTube domains, and malformed IDs.
 */
export function parseYouTubeUrl(
  rawInput: string
): { valid: true; data: ParsedYouTubeLink } | { valid: false; error: string } {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Paste a YouTube or YouTube Music link.' };
  }

  // Block dangerous schemes explicitly before URL parsing
  if (/^(?:javascript|data|vbscript|file):/i.test(trimmed)) {
    return { valid: false, error: 'Only standard YouTube links (https://) are supported.' };
  }

  // Allow users to paste bare 11-char ID if desired
  if (VIDEO_ID_REGEX.test(trimmed)) {
    const embedUrl = buildSafeYouTubeEmbedUrl(trimmed, { autoplay: false })!;
    return {
      valid: true,
      data: {
        videoId: trimmed,
        startSeconds: 0,
        canonicalWatchUrl: `https://www.youtube.com/watch?v=${trimmed}`,
        embedUrl,
      },
    };
  }

  const normalizedUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalizedUrl);
  } catch {
    return { valid: false, error: 'That does not look like a valid YouTube link.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only https:// YouTube links are allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return {
      valid: false,
      error: 'Please paste a link from youtube.com, music.youtube.com, or youtu.be.',
    };
  }

  let candidateId = '';
  const pathSegments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidateId = pathSegments[0] ?? '';
  } else if (parsed.pathname === '/watch') {
    candidateId = parsed.searchParams.get('v') ?? '';
  } else if (
    pathSegments.length >= 2 &&
    (pathSegments[0] === 'embed' || pathSegments[0] === 'shorts' || pathSegments[0] === 'live')
  ) {
    candidateId = pathSegments[1] ?? '';
  } else if (parsed.searchParams.get('v')) {
    candidateId = parsed.searchParams.get('v') ?? '';
  }

  if (!VIDEO_ID_REGEX.test(candidateId)) {
    return {
      valid: false,
      error: 'Could not find a YouTube video ID in that link. Copy the Share link from YouTube.',
    };
  }

  const startSeconds = parseTimestampToSeconds(
    parsed.searchParams.get('t') ?? parsed.searchParams.get('start')
  );
  const embedUrl = buildSafeYouTubeEmbedUrl(candidateId, {
    autoplay: false,
    startSeconds,
  })!;

  return {
    valid: true,
    data: {
      videoId: candidateId,
      startSeconds,
      canonicalWatchUrl: `https://www.youtube.com/watch?v=${candidateId}${
        startSeconds > 0 ? `&t=${startSeconds}s` : ''
      }`,
      embedUrl,
    },
  };
}
