export interface DprBounds {
  initial: number;
  min: number;
  max: number;
}

export interface FrameloopState {
  isSoftwareGl: boolean;
  isPausedByModal: boolean;
  isTabHidden: boolean;
}

/**
 * Computes crisp yet GPU-friendly devicePixelRatio bounds calibrated per form factor.
 * Caps portrait mobile GPUs to prevent thermal throttling while preserving sharp typography.
 */
export function computeOptimalDprBounds(
  devicePixelRatio: number,
  isPortrait: boolean,
  isSoftwareGl: boolean
): DprBounds {
  if (isSoftwareGl) {
    // Portrait phones have small CSS viewports (~390px), so 1.5x keeps text crisp even in software WebGL
    return isPortrait
      ? { initial: 1.5, min: 1.25, max: 1.5 }
      : { initial: 1, min: 1, max: 1 };
  }
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  if (isPortrait) {
    // Always supersample narrow mobile viewports to >= 1.85x (even on 1x desktop previews) for print-sharp 3D text
    const max = Math.min(Math.max(safeDpr, 2.0), 2.25);
    const initial = Math.min(max, Math.max(1.85, safeDpr));
    return {
      initial: Number(initial.toFixed(2)),
      min: 1.5,
      max: Number(max.toFixed(2)),
    };
  }
  const max = Math.min(Math.max(safeDpr, 1.5), 2.0);
  const initial = Math.min(max, Math.max(1.5, safeDpr));
  return {
    initial: Number(initial.toFixed(2)),
    min: 1.15,
    max: Number(max.toFixed(2)),
  };
}

/**
 * Picks power-of-two directional shadow map resolution (512 on phones for 4x faster shadow passes,
 * 1024 on desktop displays).
 */
export function computeShadowMapSize(isPortrait: boolean, isSoftwareGl: boolean): number {
  if (isSoftwareGl) return 512;
  return isPortrait ? 512 : 1024;
}

/**
 * Resolves the optimal R3F Canvas frameloop:
 * pauses continuous GPU rendering whenever a full-screen modal covers the canvas or the tab is hidden.
 */
export function resolveCanvasFrameloop(state: FrameloopState): 'always' | 'demand' | 'never' {
  if (state.isTabHidden) return 'never';
  if (state.isSoftwareGl || state.isPausedByModal) return 'demand';
  return 'always';
}
