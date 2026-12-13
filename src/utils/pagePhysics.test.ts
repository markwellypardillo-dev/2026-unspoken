import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import type { DiaryBook } from '../types/diary.ts';
import {
  WALL_BOOKS_PER_PAGE,
  computeWallBookLayout,
  createDrapedRibbonGeometry,
  evaluateCurvedPageVertex,
  evaluatePageTurnEase,
  findLastWrittenBookmarkPosition,
  paginateWallBooks,
} from './pagePhysics.ts';

function makeMockBook(pages: Array<{ leftBody: string; rightBody: string }>): DiaryBook {
  return {
    id: 'mock-book',
    ownerId: 'guest-1',
    penName: 'Test',
    title: 'Test Diary',
    subtitle: '',
    coverMaterial: 'linen',
    coverColor: '#2B3A31',
    foilColor: '#DECBA8',
    primaryMood: 'Quiet Hope',
    visibility: 'private',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    spreads: pages.map((p, idx) => ({
      id: `sp-${idx}`,
      left: {
        id: `p-${idx}-l`,
        heading: p.leftBody ? 'Entry' : '',
        body: p.leftBody,
        date: 'May 2026',
        mood: 'Quiet Hope',
        paperStyle: 'ruled',
        photos: [],
      },
      right: {
        id: `p-${idx}-r`,
        heading: p.rightBody ? 'Entry' : '',
        body: p.rightBody,
        date: 'May 2026',
        mood: 'Quiet Hope',
        paperStyle: 'ruled',
        photos: [],
      },
    })),
  };
}

describe('3D curved page physics, silk bookmark & responsive wall layout', () => {
  it('sweeps fore-edge from +X (right) at t=0 to -X (left) at t=1 with organic mid-turn lift & corner-first peel', () => {
    const base = { pageWidth: 1.5, pageHeight: 2.0, baseY: 0.05, leftBaseY: 0.14 };
    const rightRest = evaluateCurvedPageVertex(1, 0.5, { ...base, turnProgress: 0 });
    const midTurn = evaluateCurvedPageVertex(1, 0.5, { ...base, turnProgress: 0.5 });
    const leftRest = evaluateCurvedPageVertex(1, 0.5, { ...base, turnProgress: 1 });

    assert.ok(rightRest.x > 1.3, `Expected right fore-edge x > 1.3, got ${rightRest.x}`);
    assert.ok(leftRest.x < -1.3, `Expected left fore-edge x < -1.3, got ${leftRest.x}`);
    assert.ok(
      midTurn.y > rightRest.y + 0.8,
      `Expected dramatic mid-turn vertical lift, got ${midTurn.y} vs ${rightRest.y}`
    );

    // Diagonal peel: during a forward turn, bottom outer corner (v=0) leads top outer corner (v=1) toward -X
    const bottomCorner = evaluateCurvedPageVertex(1, 0, {
      ...base,
      turnProgress: 0.45,
      turnDirection: 'next',
    });
    const topCorner = evaluateCurvedPageVertex(1, 1, {
      ...base,
      turnProgress: 0.45,
      turnDirection: 'next',
    });
    assert.ok(
      bottomCorner.x < topCorner.x,
      `Expected bottom outer corner to lead top corner during forward peel (${bottomCorner.x} < ${topCorner.x})`
    );
  });

  it('produces a smooth monotonic paper-weight turn easing curve without initial yank', () => {
    assert.equal(evaluatePageTurnEase(0), 0);
    assert.equal(evaluatePageTurnEase(1), 1);

    let prev = 0;
    for (let i = 1; i <= 20; i++) {
      const val = evaluatePageTurnEase(i / 20);
      assert.ok(val >= prev, `Ease must be monotonically non-decreasing at step ${i}`);
      prev = val;
    }

    // Gentle launch & soft settle: first 10% moves less than middle 10%
    const startDelta = evaluatePageTurnEase(0.1) - evaluatePageTurnEase(0);
    const midDelta = evaluatePageTurnEase(0.55) - evaluatePageTurnEase(0.45);
    assert.ok(midDelta > startDelta, `Expected faster mid-air sweep (${midDelta}) than launch (${startDelta})`);
  });

  it('keeps spine vertices anchored near x=0 throughout the page turn', () => {
    const base = { pageWidth: 1.5, pageHeight: 2.0, baseY: 0.05 };
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const spinePt = evaluateCurvedPageVertex(0, 0.5, { ...base, turnProgress: t });
      assert.ok(Math.abs(spinePt.x) < 0.06, `Spine drifted at t=${t}: x=${spinePt.x}`);
    }
  });

  it('places the bookmark at the exact last written page across multi-spread diaries', () => {
    const bookWithSecondSpreadLeft = makeMockBook([
      { leftBody: 'Page 1 notes', rightBody: 'Page 2 notes' },
      { leftBody: 'Latest confession on page 3', rightBody: '' },
      { leftBody: '', rightBody: '' },
    ]);
    const locLeft = findLastWrittenBookmarkPosition(bookWithSecondSpreadLeft);
    assert.equal(locLeft.spreadIndex, 1);
    assert.equal(locLeft.side, 'left');
    assert.ok(locLeft.depthRatio > 0.4 && locLeft.depthRatio < 0.75);

    const bookWithFinalPage = makeMockBook([
      { leftBody: 'Entry 1', rightBody: 'Entry 2' },
      { leftBody: 'Entry 3', rightBody: 'Final entry on page 4' },
    ]);
    const locFinal = findLastWrittenBookmarkPosition(bookWithFinalPage);
    assert.equal(locFinal.spreadIndex, 1);
    assert.equal(locFinal.side, 'right');
    assert.ok(locFinal.depthRatio > 0.7);
  });

  it('generates a draped woven ribbon BufferGeometry with an authentic V-notch swallowtail tip', () => {
    const geom = createDrapedRibbonGeometry({
      points: [
        new THREE.Vector3(0, 0.12, 0),
        new THREE.Vector3(0.05, 0.06, 0.25),
        new THREE.Vector3(0.08, 0.01, 0.55),
        new THREE.Vector3(0.1, 0.01, 0.85),
      ],
      width: 0.07,
      lengthSegments: 16,
      widthSegments: 6,
      notchDepth: 0.07,
    });
    const pos = geom.attributes.position as THREE.BufferAttribute;
    assert.ok(pos.count > 100);
    assert.ok(geom.index && geom.index.count > 0);

    // At the final row (r = 16), the center vertex (c = 3) must be pulled back in Z relative to outer edges (c = 0, c = 6)
    const rowStart = 16 * 7;
    const leftEdgeZ = pos.getZ(rowStart + 0);
    const centerNotchZ = pos.getZ(rowStart + 3);
    const rightEdgeZ = pos.getZ(rowStart + 6);
    assert.ok(
      centerNotchZ < leftEdgeZ - 0.03 && centerNotchZ < rightEdgeZ - 0.03,
      `Expected swallowtail V-notch pullback at tip center: center=${centerNotchZ}, edges=${leftEdgeZ}/${rightEdgeZ}`
    );
    geom.dispose();
  });

  it('computes 2-column portrait mobile layout and 3-column desktop layout capped at 6 books', () => {
    const mobile = computeWallBookLayout(6, true);
    assert.equal(mobile.length, 6);
    const distinctMobileX = new Set(mobile.map((b) => Math.round(b.pos[0] * 100)));
    assert.equal(distinctMobileX.size, 2);

    const desktop = computeWallBookLayout(6, false);
    assert.equal(desktop.length, 6);
    const distinctDesktopX = new Set(desktop.map((b) => Math.round(b.pos[0] * 100)));
    assert.equal(distinctDesktopX.size, 3);

    const capped = computeWallBookLayout(20, false);
    assert.equal(capped.length, WALL_BOOKS_PER_PAGE);
  });

  it('paginates 0, 12, and 50 books strictly at 6 books per page with safe bounds clamping', () => {
    assert.equal(WALL_BOOKS_PER_PAGE, 6);

    const empty = paginateWallBooks([], 0);
    assert.equal(empty.totalPages, 1);
    assert.equal(empty.currentPage, 0);
    assert.equal(empty.pageItems.length, 0);

    const twelve = Array.from({ length: 12 }, (_, i) => `book-${i + 1}`);
    const page1 = paginateWallBooks(twelve, 0);
    const page2 = paginateWallBooks(twelve, 1);
    assert.equal(page1.totalPages, 2);
    assert.equal(page1.pageItems.length, 6);
    assert.deepEqual(page1.pageItems, ['book-1', 'book-2', 'book-3', 'book-4', 'book-5', 'book-6']);
    assert.equal(page2.pageItems.length, 6);
    assert.deepEqual(page2.pageItems, ['book-7', 'book-8', 'book-9', 'book-10', 'book-11', 'book-12']);

    const fifty = Array.from({ length: 50 }, (_, i) => `book-${i + 1}`);
    const pFirst = paginateWallBooks(fifty, -5);
    assert.equal(pFirst.totalPages, 9);
    assert.equal(pFirst.currentPage, 0);
    assert.equal(pFirst.pageItems.length, 6);

    const pMid = paginateWallBooks(fifty, 4);
    assert.equal(pMid.currentPage, 4);
    assert.equal(pMid.pageItems.length, 6);
    assert.equal(pMid.pageItems[0], 'book-25');
    assert.equal(pMid.pageItems[5], 'book-30');

    const pLast = paginateWallBooks(fifty, 99);
    assert.equal(pLast.currentPage, 8);
    assert.equal(pLast.pageItems.length, 2);
    assert.deepEqual(pLast.pageItems, ['book-49', 'book-50']);
  });
});


