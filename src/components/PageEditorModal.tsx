import React, { useRef, useState } from 'react';
import { AlertCircle, Check, ImagePlus, Trash2, X } from 'lucide-react';
import { renderPolaroidPreviewDataUrl } from '../three/pageTextureManager';
import {
  MOOD_TAGS,
  type DiaryPage,
  type DiarySpread,
  type MoodTag,
  type PaperStyle,
  type PolaroidPhoto,
} from '../types/diary';
import {
  DEFAULT_MIN_HUMAN_DWELL_MS,
  DEFAULT_SAVE_COOLDOWN_MS,
  globalRateLimiter,
  verifyHumanInteraction,
} from '../utils/antiBot';
import { sanitizeAndReencodeImage, sanitizePlainText } from '../utils/imageSanitizer';

interface PageEditorModalProps {
  spread: DiarySpread;
  spreadIndex: number;
  initialSide?: 'left' | 'right';
  onClose: () => void;
  onSaveSpread: (updated: DiarySpread) => Promise<void> | void;
}

export const PageEditorModal: React.FC<PageEditorModalProps> = ({
  spread,
  spreadIndex,
  initialSide = 'left',
  onClose,
  onSaveSpread,
}) => {
  const [side, setSide] = useState<'left' | 'right'>(initialSide);
  const [draft, setDraft] = useState<DiarySpread>(() => ({
    id: spread.id,
    left: { ...spread.left, photos: spread.left.photos.map((p) => ({ ...p })) },
    right: { ...spread.right, photos: spread.right.photos.map((p) => ({ ...p })) },
  }));

  const [honeypot, setHoneypot] = useState('');
  const [openedAt] = useState(() => Date.now());
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePage: DiaryPage = side === 'left' ? draft.left : draft.right;

  const updateActivePage = (patch: Partial<DiaryPage>) => {
    setDraft((prev) => ({
      ...prev,
      [side]: { ...prev[side], ...patch },
    }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;

    setErrorMsg(null);
    if (activePage.photos.length >= 2) {
      setErrorMsg('Each page holds up to 2 taped Polaroids for clean typography.');
      return;
    }

    setUploading(true);
    try {
      const sanitized = await sanitizeAndReencodeImage(file);
      const newPhoto: PolaroidPhoto = {
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl: sanitized.dataUrl,
        caption: '',
        x: activePage.photos.length === 0 ? 0.52 : 0.34,
        y: 0.72,
        rotation: activePage.photos.length === 0 ? -3 : 4,
      };
      updateActivePage({ photos: [...activePage.photos, newPhoto] });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to attach photograph. Use JPEG, PNG, or WebP.'
      );
    } finally {
      setUploading(false);
    }
  };

  const updatePhoto = (photoId: string, patch: Partial<PolaroidPhoto>) => {
    updateActivePage({
      photos: activePage.photos.map((p) => (p.id === photoId ? { ...p, ...patch } : p)),
    });
  };

  const removePhoto = (photoId: string) => {
    updateActivePage({
      photos: activePage.photos.filter((p) => p.id !== photoId),
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const now = Date.now();
    const humanCheck = verifyHumanInteraction({
      honeypotValue: honeypot,
      formOpenedAtMs: openedAt,
      nowMs: now,
      minDwellMs: DEFAULT_MIN_HUMAN_DWELL_MS,
    });
    if (!humanCheck.allowed) {
      setErrorMsg(humanCheck.reason ?? 'Please take a moment before saving.');
      return;
    }

    const rate = globalRateLimiter.check('save_spread', DEFAULT_SAVE_COOLDOWN_MS, now);
    if (!rate.allowed) {
      setErrorMsg(rate.message ?? 'Please wait a few seconds before saving again.');
      return;
    }

    const cleanPage = (p: DiaryPage): DiaryPage => ({
      ...p,
      heading: sanitizePlainText(p.heading, { maxLength: 90 }),
      body: sanitizePlainText(p.body, { maxLength: 1400, multiline: true }),
      date: sanitizePlainText(p.date, { maxLength: 32 }) || '2026',
      photos: p.photos.map((ph) => ({
        ...ph,
        caption: sanitizePlainText(ph.caption, { maxLength: 60 }),
      })),
    });

    setSaving(true);
    try {
      globalRateLimiter.record('save_spread', now);
      await onSaveSpread({
        id: draft.id,
        left: cleanPage(draft.left),
        right: cleanPage(draft.right),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save your spread.');
    } finally {
      setSaving(false);
    }
  };

  const leftNum = String(spreadIndex * 2 + 1).padStart(2, '0');
  const rightNum = String(spreadIndex * 2 + 2).padStart(2, '0');

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/48 glass-backdrop sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Edit diary spread"
      data-testid="page-editor-modal"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-2xl max-h-[92dvh] surface-sheet rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden animate-glass-modal"
      >
        {/* Mobile bottom-sheet grab bar */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-black/8 dark:border-white/8">
          <div>
            <h2 className="font-editorial text-base sm:text-lg font-medium text-[var(--ink-primary)]">
              Spread {spreadIndex + 1}
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Saved directly onto the 3D cotton paper texture
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close page editor"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invisible Anti-Bot Honeypot */}
        <div className="sr-only" aria-hidden="true">
          <label htmlFor="page-editor-website">Leave blank</label>
          <input
            id="page-editor-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {/* Scrollable Editor Body */}
        <div className="flex-1 overflow-y-auto editorial-scroll px-4 sm:px-6 py-4 space-y-4">
          {/* Page Side Switcher + Paper Style */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="surface-subtle rounded-xl p-1 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSide('left')}
                data-testid="editor-side-left"
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-tactile ${
                  side === 'left'
                    ? 'surface-elevated text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Left · p. {leftNum}
              </button>
              <button
                type="button"
                onClick={() => setSide('right')}
                data-testid="editor-side-right"
                className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-tactile ${
                  side === 'right'
                    ? 'surface-elevated text-[var(--ink-primary)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Right · p. {rightNum}
              </button>
            </div>

            <div className="surface-subtle rounded-xl p-1 flex items-center gap-1">
              {(['ruled', 'blank'] as PaperStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => updateActivePage({ paperStyle: style })}
                  className={`min-h-[38px] px-3 rounded-lg text-xs font-medium capitalize transition-tactile ${
                    activePage.paperStyle === style
                      ? 'surface-elevated text-[var(--ink-primary)]'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Date & Mood Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">Date Stamp</span>
              <input
                type="text"
                value={activePage.date}
                maxLength={32}
                onChange={(e) => updateActivePage({ date: e.target.value })}
                placeholder="Oct 14, 2026"
                className="min-h-[44px] px-3 rounded-xl surface-subtle text-sm text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-[var(--ink-muted)]">2026 Mood</span>
              <select
                value={activePage.mood}
                onChange={(e) => updateActivePage({ mood: e.target.value as MoodTag })}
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

          {/* Heading */}
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Page Heading</span>
            <input
              type="text"
              value={activePage.heading}
              maxLength={90}
              onChange={(e) => updateActivePage({ heading: e.target.value })}
              placeholder="A quiet title for this page..."
              className="min-h-[44px] px-3 rounded-xl surface-subtle font-editorial text-base text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40"
            />
          </label>

          {/* Confession / Reflection Body */}
          <label className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                Your 2026 Reflection
              </span>
              <span className="font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                {activePage.body.length} / 1400
              </span>
            </div>
            <textarea
              rows={5}
              value={activePage.body}
              maxLength={1400}
              onChange={(e) => updateActivePage({ body: e.target.value })}
              placeholder="Write what stayed unspoken in 2026..."
              data-testid="page-body-textarea"
              className="p-3 rounded-xl surface-subtle font-editorial text-sm sm:text-base leading-relaxed text-[var(--ink-primary)] outline-none focus:ring-2 focus:ring-[var(--accent-primary)]/40 resize-y min-h-[120px]"
            />
          </label>

          {/* Attached Sanitized Polaroids */}
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-medium text-[var(--ink-primary)]">
                  Taped Polaroid Photos ({activePage.photos.length}/2)
                </h3>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  JPEG, PNG, or WebP up to 5 MB · Re-encoded cleanly with metadata stripped
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
                className="hidden"
                data-testid="polaroid-file-input"
              />
              <button
                type="button"
                disabled={uploading || activePage.photos.length >= 2}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 rounded-xl surface-subtle text-xs font-medium text-[var(--ink-primary)] flex items-center gap-1.5 disabled:opacity-40 shrink-0"
              >
                <ImagePlus className="w-4 h-4" />
                <span>{uploading ? 'Sanitizing...' : 'Attach Photo'}</span>
              </button>
            </div>

            {activePage.photos.map((photo) => (
              <div
                key={photo.id}
                className="p-3 rounded-xl surface-subtle flex flex-col sm:flex-row gap-3"
              >
                <img
                  src={renderPolaroidPreviewDataUrl(photo.dataUrl)}
                  alt={photo.caption || 'Attached Polaroid'}
                  className="w-20 h-20 object-cover rounded-lg shrink-0 bg-black/10"
                />
                <div className="flex-1 space-y-2 min-w-0">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={photo.caption}
                      maxLength={60}
                      onChange={(e) => updatePhoto(photo.id, { caption: e.target.value })}
                      placeholder="Short Polaroid caption..."
                      className="flex-1 min-h-[38px] px-2.5 rounded-lg surface-elevated text-xs text-[var(--ink-primary)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(photo.id)}
                      aria-label="Remove Polaroid"
                      className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-red-700 dark:hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] text-[var(--ink-muted)]">
                    <label className="flex flex-col gap-0.5">
                      <span>Horizontal</span>
                      <input
                        type="range"
                        min={0.22}
                        max={0.78}
                        step={0.02}
                        value={photo.x}
                        onChange={(e) => updatePhoto(photo.id, { x: Number(e.target.value) })}
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span>Vertical</span>
                      <input
                        type="range"
                        min={0.35}
                        max={0.82}
                        step={0.02}
                        value={photo.y}
                        onChange={(e) => updatePhoto(photo.id, { y: Number(e.target.value) })}
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span>Tilt ({photo.rotation}°)</span>
                      <input
                        type="range"
                        min={-10}
                        max={10}
                        step={1}
                        value={photo.rotation}
                        onChange={(e) =>
                          updatePhoto(photo.id, { rotation: Number(e.target.value) })
                        }
                      />
                    </label>
                  </div>
                </div>
              </div>
            ))}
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

        {/* Sticky Footer Save CTA */}
        <div className="px-4 sm:px-6 py-3 pb-safe border-t border-black/8 dark:border-white/8 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            data-testid="save-spread-btn"
            className="min-h-[48px] px-5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] text-sm font-medium flex items-center gap-2 disabled:opacity-50 transition-tactile"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save onto 3D Page'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
