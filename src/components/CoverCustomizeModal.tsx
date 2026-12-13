import React, { useMemo, useState } from 'react';
import { AlertCircle, Check, Fingerprint, Music, X } from 'lucide-react';
import {
  COVER_COLORS,
  COVER_MATERIALS,
  MOOD_TAGS,
  type CoverMaterial,
  type DiaryBook,
  type DiarySoundtrack,
  type GuestIdentity,
  type MoodTag,
} from '../types/diary';
import {
  DEFAULT_MIN_HUMAN_DWELL_MS,
  verifyHumanInteraction,
} from '../utils/antiBot';
import { sanitizePlainText } from '../utils/imageSanitizer';
import { parseYouTubeUrl } from '../utils/youtubeParser';

interface CoverCustomizeModalProps {
  book: DiaryBook;
  guest: GuestIdentity;
  onClose: () => void;
  onSave: (patch: {
    penName: string;
    title: string;
    subtitle: string;
    coverMaterial: CoverMaterial;
    coverColor: string;
    foilColor: string;
    primaryMood: MoodTag;
    soundtrack: DiarySoundtrack | null;
  }) => Promise<void> | void;
}

export const CoverCustomizeModal: React.FC<CoverCustomizeModalProps> = ({
  book,
  guest,
  onClose,
  onSave,
}) => {
  const [penName, setPenName] = useState(book.penName || guest.penName || 'Anonymous');
  const [title, setTitle] = useState(book.title);
  const [subtitle, setSubtitle] = useState(book.subtitle);
  const [coverMaterial, setCoverMaterial] = useState<CoverMaterial>(book.coverMaterial);
  const [coverColor, setCoverColor] = useState(book.coverColor);
  const [foilColor, setFoilColor] = useState(book.foilColor);
  const [primaryMood, setPrimaryMood] = useState<MoodTag>(book.primaryMood);

  // Optional YouTube Soundtrack pasted right onto the diary
  const [musicUrl, setMusicUrl] = useState(
    book.soundtrack
      ? `https://www.youtube.com/watch?v=${book.soundtrack.videoId}${
          book.soundtrack.startSeconds > 0 ? `&t=${book.soundtrack.startSeconds}s` : ''
        }`
      : ''
  );
  const [musicTitle, setMusicTitle] = useState(book.soundtrack?.title ?? '');

  const [honeypot, setHoneypot] = useState('');
  const [openedAt] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const parsedMusic = useMemo(() => {
    if (!musicUrl.trim()) return null;
    return parseYouTubeUrl(musicUrl);
  }, [musicUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const check = verifyHumanInteraction({
      honeypotValue: honeypot,
      formOpenedAtMs: openedAt,
      nowMs: Date.now(),
      minDwellMs: DEFAULT_MIN_HUMAN_DWELL_MS,
    });
    if (!check.allowed) {
      setErrorMsg(check.reason ?? 'Please wait a brief moment before saving.');
      return;
    }

    let nextSoundtrack: DiarySoundtrack | null = null;
    if (musicUrl.trim()) {
      const parsed = parseYouTubeUrl(musicUrl);
      if (!parsed.valid) {
        setErrorMsg(parsed.error);
        return;
      }
      nextSoundtrack = {
        videoId: parsed.data.videoId,
        startSeconds: parsed.data.startSeconds,
        title: sanitizePlainText(musicTitle, { maxLength: 80 }) || 'Diary Soundtrack',
      };
    }

    const cleanPen = sanitizePlainText(penName, { maxLength: 40 }) || 'Anonymous';
    const cleanTitle = sanitizePlainText(title, { maxLength: 60 }) || 'My 2026 Unspoken';
    const cleanSubtitle = sanitizePlainText(subtitle, { maxLength: 80 });

    setSaving(true);
    try {
      await onSave({
        penName: cleanPen,
        title: cleanTitle,
        subtitle: cleanSubtitle,
        coverMaterial,
        coverColor,
        foilColor,
        primaryMood,
        soundtrack: nextSoundtrack,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save cover settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/48 glass-backdrop sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Customize book cover and guest pen-name"
      data-testid="cover-customize-modal"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg max-h-[92dvh] surface-sheet rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden animate-glass-modal"
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-black/8 dark:border-white/8">
          <div>
            <h2 className="font-editorial text-base sm:text-lg font-medium text-[var(--ink-primary)]">
              Cover, Identity & Soundtrack
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Customize your binding, pen-name, and YouTube song
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cover editor"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invisible Anti-Bot Honeypot */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="cover-editor-company">Leave empty</label>
          <input
            id="cover-editor-company"
            name="company"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        <div className="flex-1 overflow-y-auto editorial-scroll px-4 sm:px-6 py-4 space-y-4">
          {/* Locked single-guest device notice */}
          <div className="p-3 rounded-xl surface-subtle flex items-start gap-2.5">
            <Fingerprint className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <p className="font-medium text-[var(--ink-primary)]">
                Single Guest Diary Locked to This Device
              </p>
              <p className="text-[var(--ink-muted)] mt-0.5">
                Device ID:{' '}
                <span className="font-mono-tabular text-[var(--ink-primary)]">
                  {guest.guestId}
                </span>
                {' · '}No password required. Pen-name can be edited anytime.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Pen-Name</span>
              <input
                type="text"
                value={penName}
                maxLength={40}
                onChange={(e) => setPenName(e.target.value)}
                placeholder="Anonymous"
                data-testid="pen-name-input"
                className="min-h-[44px] px-3 rounded-xl surface-subtle text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Primary 2026 Mood</span>
              <select
                value={primaryMood}
                onChange={(e) => setPrimaryMood(e.target.value as MoodTag)}
                className="min-h-[44px] px-3 rounded-xl surface-subtle text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              >
                {MOOD_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Diary Title</span>
            <input
              type="text"
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="My 2026 Unspoken"
              data-testid="diary-title-input"
              className="min-h-[44px] px-3 rounded-xl surface-subtle font-editorial text-base text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
            />
          </label>

          {/* Diary YouTube Soundtrack (Auto-plays for readers when they open this book) */}
          <div className="p-3.5 rounded-xl surface-subtle space-y-2.5">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div>
                <p className="text-xs font-medium text-[var(--ink-primary)]">
                  Diary YouTube Song (Plays Automatically for Readers)
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  Paste a YouTube link so it starts playing whenever someone opens your diary
                </p>
              </div>
            </div>

            <input
              type="url"
              value={musicUrl}
              onChange={(e) => setMusicUrl(e.target.value)}
              placeholder="https://youtu.be/... or youtube.com/watch?v=..."
              data-testid="cover-youtube-url-input"
              className="w-full min-h-[42px] px-3 rounded-lg surface-elevated text-xs sm:text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
            />

            {musicUrl.trim() && (
              <input
                type="text"
                value={musicTitle}
                maxLength={80}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Song title / artist (optional)"
                data-testid="cover-youtube-title-input"
                className="w-full min-h-[40px] px-3 rounded-lg surface-elevated text-xs text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              />
            )}

            {parsedMusic && !parsedMusic.valid && (
              <p className="text-[11px] text-red-700 dark:text-red-300">{parsedMusic.error}</p>
            )}
          </div>

          {/* Cover Material Picker */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Binding Material</span>
            <div className="grid grid-cols-3 gap-2">
              {COVER_MATERIALS.map((mat) => {
                const active = coverMaterial === mat.id;
                return (
                  <button
                    key={mat.id}
                    type="button"
                    onClick={() => setCoverMaterial(mat.id)}
                    data-testid={`material-${mat.id}`}
                    className={`min-h-[64px] p-2.5 rounded-xl text-left flex flex-col justify-between transition-tactile border ${
                      active
                        ? 'border-[var(--accent-primary)] surface-elevated'
                        : 'border-transparent surface-subtle'
                    }`}
                  >
                    <span className="text-xs font-medium text-[var(--ink-primary)]">
                      {mat.label}
                    </span>
                    <span className="text-[10px] leading-tight text-[var(--ink-muted)]">
                      {mat.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editorial Cover Swatches */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Cover Color</span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {COVER_COLORS.map((swatch) => {
                const selected = coverColor.toLowerCase() === swatch.hex.toLowerCase();
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => {
                      setCoverColor(swatch.hex);
                      setFoilColor(swatch.foilHex);
                    }}
                    aria-label={swatch.label}
                    className={`min-h-[52px] rounded-xl p-1.5 flex flex-col items-center justify-center gap-1 border transition-tactile ${
                      selected
                        ? 'border-[var(--accent-primary)] surface-elevated'
                        : 'border-transparent surface-subtle'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-black/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="text-[10px] text-[var(--ink-muted)] truncate w-full text-center">
                      {swatch.label.split(' ')[1] ?? swatch.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3 pb-safe border-t border-black/8 dark:border-white/8 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-[var(--ink-muted)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            data-testid="save-cover-btn"
            className="min-h-[48px] px-5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] text-sm font-medium flex items-center gap-2 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Applying...' : 'Apply to Book'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
