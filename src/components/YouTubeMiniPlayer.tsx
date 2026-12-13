import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Music, Play, SlidersHorizontal, X } from 'lucide-react';
import type { DiarySoundtrack } from '../types/diary';
import { buildSafeYouTubeEmbedUrl, formatSecondsToTimestamp } from '../utils/youtubeParser';

interface YouTubeMiniPlayerProps {
  track: DiarySoundtrack;
  sourceLabel: string;
  isPlaying: boolean;
  /** Unique session key per book-open gesture so iframe reloads and auto-starts cleanly */
  playSessionKey: string;
  onStartPlay: () => void;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

export const YouTubeMiniPlayer: React.FC<YouTubeMiniPlayerProps> = ({
  track,
  sourceLabel,
  isPlaying,
  playSessionKey,
  onStartPlay,
  onOpenSettings,
  onDismiss,
}) => {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setExpanded(false);
  }, [playSessionKey, isPlaying]);

  const embedUrl = useMemo(
    () =>
      buildSafeYouTubeEmbedUrl(track.videoId, {
        autoplay: true,
        startSeconds: track.startSeconds,
        loop: false,
      }),
    [track.videoId, track.startSeconds]
  );

  if (!embedUrl) return null;

  return (
    <aside
      aria-label="Diary YouTube soundtrack player"
      data-testid="youtube-mini-player"
      data-playing={isPlaying ? 'true' : 'false'}
      data-video-id={track.videoId}
      className="fixed top-[62px] sm:top-[68px] left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-20 w-[calc(100vw-20px)] max-w-[448px] sm:w-[292px] surface-elevated rounded-2xl overflow-hidden animate-bar-enter"
    >
      {/* Ultra-slim single-row audio strip that harmonizes with the top bar */}
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg surface-subtle flex items-center justify-center shrink-0 text-[var(--accent-primary)]">
            {isPlaying ? (
              <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                <span className="w-[2.5px] h-full rounded-full bg-current origin-bottom animate-eq-1" />
                <span className="w-[2.5px] h-full rounded-full bg-current origin-bottom animate-eq-2" />
                <span className="w-[2.5px] h-full rounded-full bg-current origin-bottom animate-eq-3" />
              </span>
            ) : (
              <Music className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-[12px] font-medium text-[var(--ink-primary)] truncate">
              {track.title}
            </p>
            <p className="text-[10.5px] text-[var(--ink-muted)] truncate">
              {isPlaying ? 'Playing · ' : ''}
              {sourceLabel}
              {track.startSeconds > 0 ? ` · ${formatSecondsToTimestamp(track.startSeconds)}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {!isPlaying ? (
            <button
              type="button"
              onClick={() => onStartPlay()}
              data-testid="mini-player-play-btn"
              aria-label="Play YouTube soundtrack"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-[var(--accent-primary)] text-[#FAF8F5] flex items-center justify-center transition-tactile active:scale-[0.95]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              data-testid="mini-player-toggle-video"
              aria-label={expanded ? 'Hide video (keeps audio playing)' : 'Show YouTube player'}
              title={expanded ? 'Hide video' : 'Show YouTube player'}
              className="min-w-[34px] min-h-[34px] rounded-lg surface-subtle flex items-center justify-center text-[var(--ink-primary)] transition-tactile active:scale-[0.95]"
            >
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Change YouTube song or ambience"
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Stop and close soundtrack player"
            className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-tactile"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Keep iframe mounted while playing so audio plays seamlessly when collapsed */}
      {isPlaying && (
        <div
          className={
            expanded
              ? 'w-full h-[146px] sm:h-[154px] bg-black border-t border-black/10 dark:border-white/10'
              : 'w-[240px] h-[135px] opacity-0 pointer-events-none absolute -z-10'
          }
        >
          <iframe
            key={`${playSessionKey}-${track.videoId}-${track.startSeconds}`}
            title={track.title}
            src={embedUrl}
            data-testid="youtube-embed-iframe"
            className="w-full h-full border-0"
            allow="autoplay; encrypted-media; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
          />
        </div>
      )}
    </aside>
  );
};
