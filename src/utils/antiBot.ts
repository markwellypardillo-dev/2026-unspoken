export interface AntiBotCheckInput {
  honeypotValue: string;
  formOpenedAtMs: number;
  nowMs: number;
  minDwellMs?: number;
}

export interface AntiBotCheckResult {
  allowed: boolean;
  reason?: string;
}

export const DEFAULT_MIN_HUMAN_DWELL_MS = 1000;
export const DEFAULT_SAVE_COOLDOWN_MS = 4000;
export const DEFAULT_PUBLISH_COOLDOWN_MS = 6000;

export function verifyHumanInteraction(input: AntiBotCheckInput): AntiBotCheckResult {
  const {
    honeypotValue,
    formOpenedAtMs,
    nowMs,
    minDwellMs = DEFAULT_MIN_HUMAN_DWELL_MS,
  } = input;

  if (honeypotValue && honeypotValue.trim().length > 0) {
    return {
      allowed: false,
      reason: 'Submission blocked by automated-activity protection.',
    };
  }

  const elapsed = nowMs - formOpenedAtMs;
  if (elapsed < minDwellMs) {
    return {
      allowed: false,
      reason: 'Please pause a moment before saving your entry.',
    };
  }

  return { allowed: true };
}

export class ActionRateLimiter {
  private lastActionTimestamps = new Map<string, number>();

  public check(
    actionKey: string,
    cooldownMs: number,
    nowMs: number = Date.now()
  ): { allowed: boolean; retryAfterMs: number; message?: string } {
    const previous = this.lastActionTimestamps.get(actionKey);
    if (previous !== undefined) {
      const elapsed = nowMs - previous;
      if (elapsed < cooldownMs) {
        const retryAfterMs = cooldownMs - elapsed;
        const seconds = Math.ceil(retryAfterMs / 1000);
        return {
          allowed: false,
          retryAfterMs,
          message: `Please wait ${seconds}s before repeating this action.`,
        };
      }
    }
    return { allowed: true, retryAfterMs: 0 };
  }

  public record(actionKey: string, nowMs: number = Date.now()): void {
    this.lastActionTimestamps.set(actionKey, nowMs);
  }

  public reset(actionKey?: string): void {
    if (actionKey) {
      this.lastActionTimestamps.delete(actionKey);
    } else {
      this.lastActionTimestamps.clear();
    }
  }
}

export const globalRateLimiter = new ActionRateLimiter();
