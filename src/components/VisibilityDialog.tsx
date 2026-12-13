import React, { useState } from 'react';
import { AlertCircle, Globe, Lock, X } from 'lucide-react';
import type { DiaryVisibility } from '../types/diary';
import {
  DEFAULT_PUBLISH_COOLDOWN_MS,
  globalRateLimiter,
} from '../utils/antiBot';

interface VisibilityDialogProps {
  currentVisibility: DiaryVisibility;
  bookTitle: string;
  penName: string;
  onClose: () => void;
  onConfirm: (nextVisibility: DiaryVisibility) => Promise<void> | void;
}

export const VisibilityDialog: React.FC<VisibilityDialogProps> = ({
  currentVisibility,
  bookTitle,
  penName,
  onClose,
  onConfirm,
}) => {
  const [selected, setSelected] = useState<DiaryVisibility>(
    currentVisibility === 'private' ? 'public' : 'private'
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirm = async () => {
    setErrorMsg(null);
    if (selected === currentVisibility) {
      onClose();
      return;
    }

    const now = Date.now();
    const rate = globalRateLimiter.check('toggle_visibility', DEFAULT_PUBLISH_COOLDOWN_MS, now);
    if (!rate.allowed) {
      setErrorMsg(rate.message ?? 'Please wait a few seconds before changing visibility again.');
      return;
    }

    setSubmitting(true);
    try {
      globalRateLimiter.record('toggle_visibility', now);
      await onConfirm(selected);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update visibility.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/48 glass-backdrop sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Diary visibility settings"
      data-testid="visibility-dialog"
    >
      <div className="w-full sm:max-w-md surface-sheet rounded-t-3xl sm:rounded-2xl overflow-hidden flex flex-col animate-glass-modal">
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-black/15 dark:bg-white/20" />
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-black/8 dark:border-white/8">
          <div>
            <h2 className="font-editorial text-base sm:text-lg font-medium text-[var(--ink-primary)]">
              Diary Visibility
            </h2>
            <p className="text-xs text-[var(--ink-muted)] truncate">
              {bookTitle} · {penName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close visibility dialog"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--ink-muted)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-4 space-y-3">
          <button
            type="button"
            onClick={() => setSelected('private')}
            data-testid="visibility-option-private"
            className={`w-full min-h-[72px] p-3.5 rounded-xl text-left flex items-start gap-3 border transition-tactile ${
              selected === 'private'
                ? 'border-[var(--accent-primary)] surface-elevated'
                : 'border-transparent surface-subtle'
            }`}
          >
            <Lock className="w-4 h-4 text-[var(--ink-primary)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-[var(--ink-primary)]">
                Keep Private (Only This Device)
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Stored locally on this device and hidden from the public 2026 Confession Wall.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelected('public')}
            data-testid="visibility-option-public"
            className={`w-full min-h-[72px] p-3.5 rounded-xl text-left flex items-start gap-3 border transition-tactile ${
              selected === 'public'
                ? 'border-[var(--accent-primary)] surface-elevated'
                : 'border-transparent surface-subtle'
            }`}
          >
            <Globe className="w-4 h-4 text-[var(--accent-primary)] shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-[var(--ink-primary)]">
                Publish to Confession Wall
              </p>
              <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                Places your bound book onto the 2026 Confession Wall so guests can read its spreads.
              </p>
            </div>
          </button>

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

        <div className="px-5 py-3 pb-safe border-t border-black/8 dark:border-white/8 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-[var(--ink-muted)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleConfirm}
            data-testid="confirm-visibility-btn"
            className="min-h-[48px] px-5 rounded-xl bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] text-[#FAF8F5] text-sm font-medium disabled:opacity-50"
          >
            {selected === 'public' ? 'Publish Publicly' : 'Keep Private'}
          </button>
        </div>
      </div>
    </div>
  );
};
