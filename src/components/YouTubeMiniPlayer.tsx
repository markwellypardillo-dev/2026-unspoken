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
  // Start collapsed as a sleek single-row audio bar tucked above the 3D book so diary text is never blocked.
  // Users can expand the video player with one tap to view/control YouTube directly.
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
      className="fixed top-[62px] sm:top-[68px] left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-20 w-[calc(100vw-24px)] max-w-[366px] sm:w-[276px] surface-float rounded-2xl overflow-hidden"
    >
      {/* Sleek Single-Row Header Strip (Sits cleanly above the 3D book on mobile & desktop) */}
      <div className="px-3 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg surface-subtle flex items-center justify-center shrink-0 text-[var(--accent-primary)]">
            <Music className="w-4 h-4" />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-medium text-[var(--ink-primary)] truncate">{track.title}</p>
            <p className="text-[10px] text-[var(--ink-muted)] truncate">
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
              className="min-w-[36px] min-h-[36px] rounded-lg bg-[var(--accent-primary)] text-[#FAF8F5] flex items-center justify-center"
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
              className="min-w-[36px] min-h-[36px] rounded-lg surface-subtle flex items-center justify-center text-[var(--ink-primary)]"
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Change YouTube song or ambience"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Stop and close soundtrack player"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Keep iframe mounted while playing so audio plays instantaneously and continues uninterrupted when collapsed */}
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
