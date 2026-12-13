import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOptimalDprBounds,
  computeShadowMapSize,
  resolveCanvasFrameloop,
} from './renderBudget.ts';

describe('3D render budget & mobile smoothness calibration', () => {
  it('caps portrait mobile DPR cleanly to prevent GPU fill-rate throttling', () => {
    const iphone3x = computeOptimalDprBounds(3, true, false);
    assert.equal(iphone3x.initial, 1.35);
    assert.equal(iphone3x.max, 1.45);
    assert.ok(iphone3x.min <= iphone3x.initial);

    const desktop2x = computeOptimalDprBounds(2, false, false);
    assert.equal(desktop2x.initial, 1.5);
    assert.equal(desktop2x.max, 1.75);

    const sw = computeOptimalDprBounds(2, false, true);
    assert.deepEqual(sw, { initial: 1, min: 1, max: 1 });
  });

  it('selects 512 shadow maps for phones and 1024 for desktop hardware GPUs', () => {
    assert.equal(computeShadowMapSize(true, false), 512);
    assert.equal(computeShadowMapSize(false, false), 1024);
    assert.equal(computeShadowMapSize(false, true), 512);
  });

  it('pauses WebGL rendering when hidden or covered by modals and resumes when active', () => {
    assert.equal(
      resolveCanvasFrameloop({ isSoftwareGl: false, isPausedByModal: false, isTabHidden: true }),
      'never'
    );
    assert.equal(
      resolveCanvasFrameloop({ isSoftwareGl: false, isPausedByModal: true, isTabHidden: false }),
      'demand'
    );
    assert.equal(
      resolveCanvasFrameloop({ isSoftwareGl: true, isPausedByModal: false, isTabHidden: false }),
      'demand'
    );
    assert.equal(
      resolveCanvasFrameloop({ isSoftwareGl: false, isPausedByModal: false, isTabHidden: false }),
      'always'
    );
  });
});
