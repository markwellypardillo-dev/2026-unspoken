import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addSpreadToDiary,
  deleteSpreadFromDiary,
  LocalDiaryRepository,
  updateDiaryCover,
} from './diaryService.ts';
import type { GuestIdentity } from '../types/diary.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
}

describe('diaryService repository and spread lifecycle', () => {
  const guest: GuestIdentity = {
    guestId: 'guest-test-2026',
    fingerprintHash: 'abc123',
    penName: 'Quiet Writer',
    createdAt: '2026-01-01T00:00:00.000Z',
  };

  it('creates a private personal diary hidden from wall until explicitly published', async () => {
    const repo = new LocalDiaryRepository(createMemoryStorage());
    const diary = await repo.getOrCreatePersonalDiary(guest);
    assert.equal(diary.visibility, 'private');

    const wallBefore = await repo.listPublicWallDiaries('All');
    assert.equal(wallBefore.length, 0);
    assert.equal(wallBefore.some((b) => b.id === diary.id), false);

    const published = await repo.updateVisibility(diary.id, guest.guestId, 'public');
    assert.equal(published?.visibility, 'public');

    const wallAfter = await repo.listPublicWallDiaries('All');
    assert.equal(wallAfter.length, 1);
    assert.equal(wallAfter.some((b) => b.id === diary.id), true);

    // Reverting to private removes it from the public wall
    await repo.updateVisibility(diary.id, guest.guestId, 'private');
    const wallReverted = await repo.listPublicWallDiaries('All');
    assert.equal(wallReverted.length, 0);
    assert.equal(wallReverted.some((b) => b.id === diary.id), false);
  });

  it('adds and deletes spreads safely while preserving at least 1 spread', async () => {
    const repo = new LocalDiaryRepository(createMemoryStorage());
    let diary = await repo.getOrCreatePersonalDiary(guest);
    assert.equal(diary.spreads.length, 1);

    const added = addSpreadToDiary(diary);
    diary = added.diary;
    assert.equal(diary.spreads.length, 2);
    assert.equal(added.newSpreadIndex, 1);

    const removed = deleteSpreadFromDiary(diary, 1);
    assert.equal(removed.diary.spreads.length, 1);

    // Deleting the last spread is a no-op
    const guarded = deleteSpreadFromDiary(removed.diary, 0);
    assert.equal(guarded.diary.spreads.length, 1);
  });

  it('updates cover material and sanitizes title/pen-name', async () => {
    const repo = new LocalDiaryRepository(createMemoryStorage());
    const diary = await repo.getOrCreatePersonalDiary(guest);
    const updated = updateDiaryCover(diary, {
      title: '<b>Autumn Letters</b>',
      coverMaterial: 'linen',
    });
    assert.equal(updated.title, 'Autumn Letters');
    assert.equal(updated.coverMaterial, 'linen');
  });

  it('persists a sanitized diary YouTube soundtrack onto the public Confession Wall and rejects invalid IDs', async () => {
    const repo = new LocalDiaryRepository(createMemoryStorage());
    const diary = await repo.getOrCreatePersonalDiary(guest);

    const withSong = updateDiaryCover(diary, {
      soundtrack: {
        videoId: 'jfKfPfyJRdk',
        title: '<b>Autumn Rain Piano</b>',
        startSeconds: 30,
      },
    });
    await repo.savePersonalDiary(withSong);
    await repo.updateVisibility(diary.id, guest.guestId, 'public');

    const wallBooks = await repo.listPublicWallDiaries('All');
    const published = wallBooks.find((b) => b.id === diary.id);
    assert.ok(published);
    assert.equal(published?.soundtrack?.videoId, 'jfKfPfyJRdk');
    assert.equal(published?.soundtrack?.title, 'Autumn Rain Piano');
    assert.equal(published?.soundtrack?.startSeconds, 30);

    // Invalid / malicious videoId is stripped to null
    const badSong = updateDiaryCover(published, {
      soundtrack: {
        videoId: 'javascript:alert(1)',
        title: 'Bad Track',
        startSeconds: 0,
      },
    });
    const savedBad = await repo.savePersonalDiary(badSong);
    assert.equal(savedBad.soundtrack, null);
  });
});
