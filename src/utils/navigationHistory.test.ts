import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDefaultPersonalDiary } from '../services/diaryService';
import {
  areNavigationStatesEqual,
  createHistoryState,
  isAppHistoryState,
  resolvePopStateTarget,
  shouldPopHistoryOnOverlayDismiss,
} from './navigationHistory';

describe('Device back-button & browser history navigation engine', () => {
  it('validates tagged AppHistoryState payloads and rejects foreign/corrupted states', () => {
    const valid = createHistoryState(2, 'mine', null, 'page-editor');
    assert.equal(isAppHistoryState(valid), true);
    assert.equal(isAppHistoryState(null), false);
    assert.equal(isAppHistoryState({ __unspokenNav: true, seq: 1, mode: 'invalid', overlay: 'none', readingBookId: null }), false);
    assert.equal(isAppHistoryState({ __unspokenNav: true, seq: 1, mode: 'wall', overlay: 'unknown', readingBookId: null }), false);
  });

  it('deduplicates identical tab/overlay transitions so rapid clicks never bloat back stack', () => {
    const a = createHistoryState(1, 'mine', null, 'none');
    const b = createHistoryState(2, 'mine', null, 'none');
    const c = createHistoryState(3, 'mine', null, 'cover-editor');
    const d = createHistoryState(4, 'reading', 'book-1', 'none');
    const e = createHistoryState(5, 'reading', 'book-2', 'none');

    assert.equal(areNavigationStatesEqual(a, b), true);
    assert.equal(areNavigationStatesEqual(a, c), false);
    assert.equal(areNavigationStatesEqual(d, e), false);
  });

  it('resolves popstate back to previous tabs, books, and falls back gracefully if a book was removed', () => {
    const sampleBook = {
      ...createDefaultPersonalDiary({
        guestId: 'guest-sister',
        fingerprintHash: 'fp',
        penName: 'Sister',
        createdAt: '2026-12-01T00:00:00.000Z',
      }),
      id: 'diary-sister-1',
      visibility: 'public' as const,
    };

    const backToBook = resolvePopStateTarget(
      createHistoryState(2, 'reading', 'diary-sister-1', 'none'),
      [sampleBook],
      null
    );
    assert.equal(backToBook.mode, 'reading');
    assert.equal(backToBook.readingBook?.id, 'diary-sister-1');
    assert.equal(backToBook.overlay, 'none');

    const removedBook = resolvePopStateTarget(
      createHistoryState(2, 'reading', 'diary-deleted', 'none'),
      [sampleBook],
      null
    );
    assert.equal(removedBook.mode, 'wall');
    assert.equal(removedBook.readingBook, null);

    const backToWall = resolvePopStateTarget(
      createHistoryState(0, 'wall', null, 'none'),
      [sampleBook],
      sampleBook
    );
    assert.equal(backToWall.mode, 'wall');
    assert.equal(backToWall.overlay, 'none');
  });

  it('pops browser history cleanly when closing a pushed overlay via UI button', () => {
    const modalEntry = createHistoryState(3, 'mine', null, 'mobile-tools');
    assert.equal(shouldPopHistoryOnOverlayDismiss(modalEntry, 'mobile-tools'), true);
    assert.equal(shouldPopHistoryOnOverlayDismiss(modalEntry, 'page-editor'), false);
    assert.equal(shouldPopHistoryOnOverlayDismiss(createHistoryState(0, 'wall', null, 'tour'), 'tour'), false);
  });
});
