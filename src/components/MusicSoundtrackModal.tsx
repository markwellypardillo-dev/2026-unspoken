import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  CloudRain,
  Disc3,
  Flame,
  Music,
  Play,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  AMBIENT_SOUNDSCAPES,
  type AmbientSoundscape,
  type AppMode,
  type DiarySoundtrack,
} from '../types/diary';
import { sanitizePlainText } from '../utils/imageSanitizer';
import {
  buildSafeYouTubeEmbedUrl,
  formatSecondsToTimestamp,
  parseTimestampToSeconds,
  parseYouTubeUrl,
} from '../utils/youtubeParser';

interface MusicSoundtrackModalProps {
  mode: AppMode;
  currentTrack: DiarySoundtrack | null;
  activeAmbient: AmbientSoundscape;
  ambientVolume: number;
  onSelectAmbient: (soundscape: AmbientSoundscape) => void;
  onChangeAmbientVolume: (vol: number) => void;
  onApplySoundtrack: (track: DiarySoundtrack | null, saveToMyDiary: boolean) => Promise<void> | void;
  onClose: () => void;
}

export const MusicSoundtrackModal: React.FC<MusicSoundtrackModalProps> = ({
  mode,
  currentTrack,
  activeAmbient,
  ambientVolume,
  onSelectAmbient,
  onChangeAmbientVolume,
  onApplySoundtrack,
  onClose,
}) => {
  const [tab, setTab] = useState<'youtube' | 'ambient'>('youtube');
  const [urlInput, setUrlInput] = useState(
    currentTrack ? `https://www.youtube.com/watch?v=${currentTrack.videoId}` : ''
  );
  const [titleInput, setTitleInput] = useState(currentTrack?.title ?? '');
  const [startInput, setStartInput] = useState(
    currentTrack && currentTrack.startSeconds > 0
      ? formatSecondsToTimestamp(currentTrack.startSeconds)
      : ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const parsedPreview = useMemo(() => {
    if (!urlInput.trim()) return null;
    return parseYouTubeUrl(urlInput);
  }, [urlInput]);

  const previewEmbedUrl = useMemo(() => {
    if (!parsedPreview || !parsedPreview.valid) return null;
    const customStart = startInput.trim()
      ? parseTimestampToSeconds(startInput)
      : parsedPreview.data.startSeconds;
    return buildSafeYouTubeEmbedUrl(parsedPreview.data.videoId, {
      autoplay: false,
      startSeconds: customStart,
    });
  }, [parsedPreview, startInput]);

  const handlePasteClipboard = async () => {
    setErrorMsg(null);
    try {
      if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          setUrlInput(text.trim());
          const check = parseYouTubeUrl(text.trim());
          if (check.valid && check.data.startSeconds > 0 && !startInput) {
            setStartInput(formatSecondsToTimestamp(check.data.startSeconds));
          }
          return;
        }
      }
      setErrorMsg('Clipboard is empty or blocked — paste your YouTube link directly into the box.');
    } catch {
      setErrorMsg('Long-press or Ctrl+V inside the link box to paste your YouTube link.');
    }
  };

  const handleApply = async (saveToMyDiary: boolean) => {
    setErrorMsg(null);
    const parsed = parseYouTubeUrl(urlInput);
    if (!parsed.valid) {
      setErrorMsg(parsed.error);
      return;
    }

    const startSeconds = startInput.trim()
      ? parseTimestampToSeconds(startInput)
      : parsed.data.startSeconds;
    const cleanTitle = sanitizePlainText(titleInput, { maxLength: 80 }) || 'My 2026 Soundtrack';

    setSaving(true);
    try {
      await onApplySoundtrack(
        {
          videoId: parsed.data.videoId,
          title: cleanTitle,
          startSeconds,
        },
        saveToMyDiary
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach soundtrack.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveTrack = async () => {
    setSaving(true);
    try {
      await onApplySoundtrack(null, mode === 'mine');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const getAmbientIcon = (id: AmbientSoundscape) => {
    if (id === 'rain') return <CloudRain className="w-4 h-4" />;
    if (id === 'fireplace') return <Flame className="w-4 h-4" />;
    if (id === 'vinyl') return <Disc3 className="w-4 h-4" />;
    return <VolumeX className="w-4 h-4" />;
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/50 glass-backdrop sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Music and desk atmosphere"
      data-testid="music-soundtrack-modal"
    >
      <div className="w-full sm:max-w-lg max-h-[92dvh] surface-sheet rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden animate-glass-modal">
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-black/8 dark:border-white/8">
          <div className="flex items-center gap-2.5">
            <Music className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <div>
              <h2 className="font-editorial text-base sm:text-lg font-medium text-[var(--ink-primary)]">
                Music & Atmosphere
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Paste a YouTube song or layer soft room ambience
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close music settings"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="px-4 sm:px-6 pt-3">
          <div className="surface-subtle rounded-xl p-1 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('youtube')}
              data-testid="music-tab-youtube"
              className={`flex-1 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-tactile ${
                tab === 'youtube'
                  ? 'surface-elevated text-[var(--ink-primary)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              YouTube Song
            </button>
            <button
              type="button"
              onClick={() => setTab('ambient')}
              data-testid="music-tab-ambient"
              className={`flex-1 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium transition-tactile ${
                tab === 'ambient'
                  ? 'surface-elevated text-[var(--ink-primary)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              Room Ambience
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto editorial-scroll px-4 sm:px-6 py-4 space-y-4">
          {tab === 'youtube' ? (
            <>
              {/* Link Input + Paste Button */}
              <div className="space-y-1.5">
                <label
                  htmlFor="youtube-link-input"
                  className="text-xs font-medium text-[var(--ink-muted)] block"
                >
                  YouTube or YouTube Music Link
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="youtube-link-input"
                    type="url"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="https://youtu.be/... or youtube.com/watch?v=..."
                    data-testid="youtube-url-input"
                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl surface-subtle text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                  />
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    aria-label="Paste from clipboard"
                    className="min-w-[44px] min-h-[44px] px-3 rounded-xl surface-subtle flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--ink-primary)] shrink-0"
                  >
                    <ClipboardPaste className="w-4 h-4" />
                    <span className="hidden sm:inline">Paste</span>
                  </button>
                </div>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {mode === 'mine'
                    ? 'Saved to your diary — when published, this song plays automatically as soon as someone opens your book. Embedded privately via youtube-nocookie.'
                    : 'Copy any Share link from YouTube, YouTube Music, or Shorts. Embedded privately via youtube-nocookie.'}
                </p>
              </div>

              {/* Song Title & Start Time */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 flex flex-col gap-1">
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    Song Label (Optional)
                  </span>
                  <input
                    type="text"
                    value={titleInput}
                    maxLength={80}
                    onChange={(e) => setTitleInput(e.target.value)}
                    placeholder="e.g. Nuvole Bianche — Piano"
                    data-testid="youtube-title-input"
                    className="min-h-[44px] px-3 rounded-xl surface-subtle text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-[var(--ink-muted)]">
                    Start At (mm:ss)
                  </span>
                  <input
                    type="text"
                    value={startInput}
                    maxLength={10}
                    onChange={(e) => setStartInput(e.target.value)}
                    placeholder="0:00"
                    data-testid="youtube-start-input"
                    className="min-h-[44px] px-3 rounded-xl surface-subtle font-mono-tabular text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
                  />
                </label>
              </div>

              {/* Live Safe Embed Preview */}
              {previewEmbedUrl && (
                <div className="rounded-xl overflow-hidden bg-black aspect-video w-full shadow-md">
                  <iframe
                    title="YouTube soundtrack preview"
                    src={previewEmbedUrl}
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture"
                    referrerPolicy="strict-origin-when-cross-origin"
                    sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                  />
                </div>
              )}

              {urlInput.trim() && parsedPreview && !parsedPreview.valid && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{parsedPreview.error}</span>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </>
          ) : (
            /* ROOM AMBIENCE TAB */
            <div className="space-y-4">
              <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                Generated gently in real time in your browser—works offline and blends softly
                underneath any YouTube song while you write or read.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                {AMBIENT_SOUNDSCAPES.map((item) => {
                  const selected = activeAmbient === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectAmbient(item.id)}
                      data-testid={`ambient-option-${item.id}`}
                      aria-pressed={selected}
                      className={`min-h-[76px] p-3 rounded-xl text-left flex flex-col justify-between border transition-tactile ${
                        selected
                          ? 'border-[var(--accent-primary)] surface-elevated'
                          : 'border-transparent surface-subtle'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[var(--ink-primary)]">
                        {getAmbientIcon(item.id)}
                        {selected && (
                          <span className="text-[10px] font-mono-tabular uppercase text-[var(--accent-primary)]">
                            Active
                          </span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-medium text-[var(--ink-primary)]">{item.label}</p>
                        <p className="text-[11px] text-[var(--ink-muted)]">{item.description}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeAmbient !== 'none' && (
                <label className="flex flex-col gap-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
                    <span className="flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5" />
                      Ambience Volume
                    </span>
                    <span className="font-mono-tabular">{Math.round(ambientVolume * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={ambientVolume}
                    onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
                    className="w-full accent-[var(--accent-primary)]"
                  />
                </label>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3 pb-safe border-t border-black/8 dark:border-white/8 flex items-center justify-between gap-2">
          {tab === 'youtube' && currentTrack ? (
            <button
              type="button"
              onClick={handleRemoveTrack}
              disabled={saving}
              data-testid="remove-soundtrack-btn"
              className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-red-700 dark:text-red-400 flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Remove</span>
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-[var(--ink-muted)]"
            >
              {tab === 'ambient' ? 'Done' : 'Cancel'}
            </button>

            {tab === 'youtube' && (
              <button
                type="button"
                disabled={saving || !parsedPreview?.valid}
                onClick={() => handleApply(mode === 'mine')}
                data-testid="apply-soundtrack-btn"
                className="min-h-[44px] px-4 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] text-xs sm:text-sm font-medium flex items-center gap-1.5 disabled:opacity-45 transition-tactile"
              >
                {mode === 'mine' ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Save to Diary & Play</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Play Song</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
