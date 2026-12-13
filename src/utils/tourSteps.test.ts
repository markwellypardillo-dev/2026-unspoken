import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  QUICK_TOUR_STEPS,
  clampTourStep,
  getNextTourStep,
  getPrevTourStep,
  getTourProgressPercent,
  hasSeenQuickTour,
  markQuickTourSeen,
} from './tourSteps.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
}

describe('Quick Tour content & navigation logic', () => {
  it('covers what the app is about and all core user features with 2 crisp highlights each', () => {
    assert.equal(QUICK_TOUR_STEPS.length, 6);
    const allText = QUICK_TOUR_STEPS.map(
      (s) => `${s.title} ${s.summary} ${s.highlights.join(' ')}`
    )
      .join(' ')
      .toLowerCase();

    assert.ok(allText.includes('2026 unspoken'));
    assert.ok(allText.includes('bookmark'));
    assert.ok(allText.includes('polaroid'));
    assert.ok(allText.includes('youtube'));
    assert.ok(allText.includes('private'));
    assert.ok(allText.includes('public'));
    assert.ok(allText.includes('sunlit'));

    for (const step of QUICK_TOUR_STEPS) {
      assert.equal(step.highlights.length, 2);
      assert.ok(step.title.length > 6);
      assert.ok(step.summary.length > 40);
    }
  });

  it('clamps step indices safely and calculates accurate progress percentages', () => {
    assert.equal(clampTourStep(-5), 0);
    assert.equal(clampTourStep(99), QUICK_TOUR_STEPS.length - 1);
    assert.equal(getNextTourStep(0), 1);
    assert.equal(getNextTourStep(QUICK_TOUR_STEPS.length - 1), QUICK_TOUR_STEPS.length - 1);
    assert.equal(getPrevTourStep(0), 0);
    assert.equal(getPrevTourStep(3), 2);
    assert.equal(getTourProgressPercent(0, 6), 17);
    assert.equal(getTourProgressPercent(5, 6), 100);
  });

  it('tracks first-visit tour completion cleanly in storage', () => {
    const store = createMemoryStorage();
    assert.equal(hasSeenQuickTour(store), false);
    markQuickTourSeen(store);
    assert.equal(hasSeenQuickTour(store), true);
  });
});
