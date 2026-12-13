import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSafeYouTubeEmbedUrl,
  parseTimestampToSeconds,
  parseYouTubeUrl,
} from './youtubeParser.ts';

describe('youtubeParser URL validation and embed safety', () => {
  it('parses standard watch, youtu.be, music.youtube.com, shorts, and timestamps', () => {
    const watch = parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m15s');
    assert.equal(watch.valid, true);
    if (watch.valid) {
      assert.equal(watch.data.videoId, 'dQw4w9WgXcQ');
      assert.equal(watch.data.startSeconds, 75);
      assert.ok(watch.data.embedUrl.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'));
    }

    const short = parseYouTubeUrl('https://youtu.be/5qap5aO4i9A?t=42');
    assert.equal(short.valid, true);
    if (short.valid) {
      assert.equal(short.data.videoId, '5qap5aO4i9A');
      assert.equal(short.data.startSeconds, 42);
    }

    const music = parseYouTubeUrl('https://music.youtube.com/watch?v=jfKfPfyJRdk&feature=share');
    assert.equal(music.valid, true);
    if (music.valid) {
      assert.equal(music.data.videoId, 'jfKfPfyJRdk');
    }

    const shorts = parseYouTubeUrl('https://youtube.com/shorts/abcdefghijk');
    assert.equal(shorts.valid, true);
  });

  it('strictly blocks javascript:, data:, non-YouTube domains, and malformed video IDs', () => {
    assert.equal(parseYouTubeUrl('javascript:alert(1)').valid, false);
    assert.equal(parseYouTubeUrl('data:text/html,<script>alert(1)</script>').valid, false);
    assert.equal(parseYouTubeUrl('https://evil.example/watch?v=dQw4w9WgXcQ').valid, false);
    assert.equal(parseYouTubeUrl('https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ').valid, false);
    assert.equal(parseYouTubeUrl('https://www.youtube.com/watch?v=short').valid, false);
    assert.equal(parseYouTubeUrl('https://www.youtube.com/watch?v=abc<script>1').valid, false);
    assert.equal(buildSafeYouTubeEmbedUrl('bad/id?x=1'), null);
  });

  it('parses human timestamps safely and caps extreme values', () => {
    assert.equal(parseTimestampToSeconds('1:30'), 90);
    assert.equal(parseTimestampToSeconds('2m05s'), 125);
    assert.equal(parseTimestampToSeconds('999999'), 43200);
    assert.equal(parseTimestampToSeconds('invalid'), 0);
  });
});
