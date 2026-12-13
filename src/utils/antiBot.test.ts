import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ActionRateLimiter, verifyHumanInteraction } from './antiBot.ts';

describe('antiBot safeguards', () => {
  it('blocks submissions when invisible honeypot is filled', () => {
    const result = verifyHumanInteraction({
      honeypotValue: 'http://spam.example',
      formOpenedAtMs: 1000,
      nowMs: 5000,
      minDwellMs: 1000,
    });
    assert.equal(result.allowed, false);
  });

  it('blocks instant automated submissions below minimum dwell threshold', () => {
    const fast = verifyHumanInteraction({
      honeypotValue: '',
      formOpenedAtMs: 1000,
      nowMs: 1200,
      minDwellMs: 1000,
    });
    assert.equal(fast.allowed, false);

    const human = verifyHumanInteraction({
      honeypotValue: '',
      formOpenedAtMs: 1000,
      nowMs: 2500,
      minDwellMs: 1000,
    });
    assert.equal(human.allowed, true);
  });

  it('enforces action cooldowns via ActionRateLimiter', () => {
    const limiter = new ActionRateLimiter();
    assert.equal(limiter.check('save', 4000, 10000).allowed, true);
    limiter.record('save', 10000);
    const blocked = limiter.check('save', 4000, 11500);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterMs > 0);
    assert.equal(limiter.check('save', 4000, 14500).allowed, true);
  });
});
