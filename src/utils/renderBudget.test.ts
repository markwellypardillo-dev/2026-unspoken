import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeOptimalDprBounds,
  computeShadowMapSize,
  resolveCanvasFrameloop,
} from './renderBudget.ts';

describe('3D render budget & mobile smoothness calibration', () => {
  it('supersamples portrait mobile DPR for print-sharp 3D text even on 1x previews while capping extreme 3x screens', () => {
    const iphone3x = computeOptimalDprBounds(3, true, false);
    assert.equal(iphone3x.initial, 2.25);
    assert.equal(iphone3x.max, 2.25);
    assert.equal(iphone3x.min, 1.5);

    const preview1x = computeOptimalDprBounds(1, true, false);
    assert.equal(preview1x.initial, 1.85);
    assert.equal(preview1x.max, 2);

    const desktop2x = computeOptimalDprBounds(2, false, false);
    assert.equal(desktop2x.initial, 2);
    assert.equal(desktop2x.max, 2);

    const swPortrait = computeOptimalDprBounds(2, true, true);
    assert.deepEqual(swPortrait, { initial: 1.5, min: 1.25, max: 1.5 });

    const swDesktop = computeOptimalDprBounds(2, false, true);
    assert.deepEqual(swDesktop, { initial: 1, min: 1, max: 1 });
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
