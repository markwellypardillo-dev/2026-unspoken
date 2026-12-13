import * as THREE from 'three';
import type { CoverMaterial } from '../types/diary';

export interface MaterialPBRMaps {
  /** Subtle neutral tonal variation & micro-AO texture multiplied with base cover color */
  albedoDetailMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
  normalScale: THREE.Vector2;
  clearcoat: number;
  clearcoatRoughness: number;
  sheen: number;
  sheenRoughness: number;
}

export interface PaperPBRMaps {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalScale: THREE.Vector2;
}

const mapCache = new Map<string, MaterialPBRMaps>();
let paperMapCache: PaperPBRMaps | null = null;
const deskMapCache = new Map<'light' | 'dark', {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}>();
let canopyShadowCache: THREE.CanvasTexture | null = null;
let contactShadowCache: THREE.CanvasTexture | null = null;
let pageEdgeTextureCache: THREE.CanvasTexture | null = null;
let headbandTextureCache: THREE.CanvasTexture | null = null;

function seededNoise(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Smooth 2D value noise for organic leather wrinkles, wood pores, and paper tooth.
 */
function smoothNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const wrap = (n: number) => ((n % period) + period) % period;
  const a = seededNoise(wrap(xi), wrap(yi), seed);
  const b = seededNoise(wrap(xi + 1), wrap(yi), seed);
  const c = seededNoise(wrap(xi), wrap(yi + 1), seed);
  const d = seededNoise(wrap(xi + 1), wrap(yi + 1), seed);

  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function buildPBRMapsFromHeight(
  height: Float32Array,
  albedoTone: Float32Array,
  size: number,
  normalStrength: number,
  roughMin: number,
  roughMax: number,
  repeatX: number,
  repeatY: number
): {
  albedoDetailMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const albCanvas = document.createElement('canvas');
  albCanvas.width = size;
  albCanvas.height = size;
  const aCtx = albCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // 3x3 Sobel kernel for clean, realistic micro-relief normals
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const gx = (tl + 2 * l + bl - (tr + 2 * r + br)) * normalStrength;
      const gy = (tl + 2 * t + tr - (bl + 2 * b + br)) * normalStrength;
      const gz = 1.0;
      const invLen = 1 / Math.sqrt(gx * gx + gy * gy + gz * gz);

      const i = y * size + x;
      const idx = i * 4;

      nImg.data[idx] = Math.round((gx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((gy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((gz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      // Subtle cavity occlusion & natural tonal patina variation
      const tone = Math.max(0.72, Math.min(1.06, albedoTone[i]));
      const lum = Math.min(255, Math.round(tone * 246));
      aImg.data[idx] = lum;
      aImg.data[idx + 1] = Math.max(0, lum - 2);
      aImg.data[idx + 2] = Math.max(0, lum - 4);
      aImg.data[idx + 3] = 255;

      // Valleys are rougher/matte; raised pebble crowns or thread ridges catch softer light
      const h = height[i];
      const roughVal = Math.round(
        Math.max(0, Math.min(1, roughMin + (1 - h) * (roughMax - roughMin))) * 255
      );
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const albedoDetailMap = new THREE.CanvasTexture(albCanvas);
  albedoDetailMap.wrapS = THREE.RepeatWrapping;
  albedoDetailMap.wrapT = THREE.RepeatWrapping;
  albedoDetailMap.repeat.set(repeatX, repeatY);
  albedoDetailMap.colorSpace = THREE.SRGBColorSpace;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.colorSpace = THREE.NoColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.colorSpace = THREE.NoColorSpace;

  return { albedoDetailMap, normalMap, roughnessMap };
}

/**
 * Lightweight normal + roughness map builder for surfaces that already render their own albedo map
 * (avoids allocating and immediately disposing a redundant full-resolution albedo canvas).
 */
function buildNormalRoughnessFromHeight(
  height: Float32Array,
  size: number,
  normalStrength: number,
  roughMin: number,
  roughMax: number,
  repeatX: number,
  repeatY: number
): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const gx = (tl + 2 * l + bl - (tr + 2 * r + br)) * normalStrength;
      const gy = (tl + 2 * t + tr - (bl + 2 * b + br)) * normalStrength;
      const gz = 1.0;
      const invLen = 1 / Math.sqrt(gx * gx + gy * gy + gz * gz);

      const i = y * size + x;
      const idx = i * 4;

      nImg.data[idx] = Math.round((gx * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round((gy * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round((gz * invLen * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;

      const h = height[i];
      const roughVal = Math.round(
        Math.max(0, Math.min(1, roughMin + (1 - h) * (roughMax - roughMin))) * 255
      );
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }

  nCtx.putImageData(nImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repeatX, repeatY);
  normalMap.colorSpace = THREE.NoColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repeatX, repeatY);
  roughnessMap.colorSpace = THREE.NoColorSpace;

  return { normalMap, roughnessMap };
}

/**
 * High-fidelity 512x512 procedural PBR maps for Pebbled Full-Grain Leather,
 * Woven Archival Linen Bookcloth, and Unbleached Matte Kraft Board.
 */
export function getCoverMaterialMaps(material: CoverMaterial): MaterialPBRMaps {
  const existing = mapCache.get(material);
  if (existing) return existing;

  const size = 512;
  const height = new Float32Array(size * size);
  const albedoTone = new Float32Array(size * size);

  if (material === 'leather') {
    // Multi-scale Worley pebbled leather + subtle organic hide creases + micro-pores
    const grid = 30;
    const ptsX = new Float32Array(grid * grid);
    const ptsY = new Float32Array(grid * grid);
    for (let gy = 0; gy < grid; gy++) {
      for (let gx = 0; gx < grid; gx++) {
        const idx = gy * grid + gx;
        ptsX[idx] = gx + 0.16 + seededNoise(gx, gy, 11) * 0.68;
        ptsY[idx] = gy + 0.16 + seededNoise(gx, gy, 29) * 0.68;
      }
    }

    for (let y = 0; y < size; y++) {
      const fy = (y / size) * grid;
      const cy = Math.floor(fy);
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * grid;
        const cx = Math.floor(fx);

        let d1 = 99;
        let d2 = 99;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const nx = ((cx + ox) % grid + grid) % grid;
            const ny = ((cy + oy) % grid + grid) % grid;
            const idx = ny * grid + nx;
            const px = ptsX[idx] + (cx + ox - nx);
            const py = ptsY[idx] + (cy + oy - ny);
            const dx = fx - px;
            const dy = fy - py;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < d1) {
              d2 = d1;
              d1 = dist;
            } else if (dist < d2) {
              d2 = dist;
            }
          }
        }

        // Rounded leather pebble dome + crisp valley crease
        const crease = Math.min(1, (d2 - d1) * 2.6);
        const dome = Math.pow(crease, 0.48);

        // Large natural hide mottling / patina + subtle fine pores
        const patina = smoothNoise((x / size) * 8, (y / size) * 8, 8, 43);
        const wrinkle = Math.abs(
          Math.sin(((x + patina * 28) / size) * Math.PI * 10 + smoothNoise((x / size) * 6, (y / size) * 6, 6, 71) * 3)
        );
        const microPore = seededNoise(x, y, 7) > 0.96 ? -0.14 : (seededNoise(x, y, 13) - 0.5) * 0.05;

        const h = Math.max(0, Math.min(1, dome * 0.8 + wrinkle * 0.12 + patina * 0.08 + microPore));
        const i = y * size + x;
        height[i] = h;
        // Creases are darker; pebble crowns show warm oiled richness
        albedoTone[i] = 0.8 + dome * 0.19 + (patina - 0.5) * 0.1;
      }
    }

    const maps = buildPBRMapsFromHeight(height, albedoTone, size, 1.85, 0.34, 0.72, 2.4, 3.0);
    const bundle: MaterialPBRMaps = {
      ...maps,
      roughness: 0.78,
      metalness: 0.05,
      normalScale: new THREE.Vector2(0.85, 0.85),
      clearcoat: 0.18,
      clearcoatRoughness: 0.58,
      sheen: 0.05,
      sheenRoughness: 0.9,
    };
    mapCache.set(material, bundle);
    return bundle;
  }

  if (material === 'linen') {
    // Authentic slubbed archival bookcloth weave (interlaced warp & weft flax threads)
    const threadPitch = 6;
    for (let y = 0; y < size; y++) {
      const rowIdx = Math.floor(y / threadPitch);
      const rowSlub = 0.86 + seededNoise(0, rowIdx, 41) * 0.28;
      const rowTone = 0.93 + seededNoise(rowIdx, 3, 59) * 0.13;
      const vLocal = (y % threadPitch) / threadPitch;
      const weftRound = Math.sin(vLocal * Math.PI);

      for (let x = 0; x < size; x++) {
        const colIdx = Math.floor(x / threadPitch);
        const colSlub = 0.86 + seededNoise(colIdx, 0, 53) * 0.28;
        const colTone = 0.93 + seededNoise(7, colIdx, 61) * 0.13;
        const uLocal = (x % threadPitch) / threadPitch;
        const warpRound = Math.sin(uLocal * Math.PI);

        const isWarpOver = ((rowIdx + colIdx) & 1) === 0;
        const primary = isWarpOver
          ? warpRound * colSlub * (0.78 + 0.22 * weftRound)
          : weftRound * rowSlub * (0.78 + 0.22 * warpRound);
        const underShadow = isWarpOver ? weftRound * 0.18 : warpRound * 0.18;
        const twistFiber =
          Math.sin((isWarpOver ? y : x) * 1.15 + seededNoise(x, y, 19) * 1.4) * 0.045;
        const flaxSpeck = seededNoise(x, y, 89) > 0.985 ? -0.15 : 0;

        const h = Math.max(0, Math.min(1, primary * 0.82 + underShadow + twistFiber));
        const i = y * size + x;
        height[i] = h;
        const threadTint = isWarpOver ? colTone : rowTone;
        albedoTone[i] = (0.83 + h * 0.18) * threadTint + flaxSpeck;
      }
    }

    const maps = buildPBRMapsFromHeight(height, albedoTone, size, 1.55, 0.72, 0.96, 2.8, 3.4);
    const bundle: MaterialPBRMaps = {
      ...maps,
      roughness: 0.9,
      metalness: 0.0,
      normalScale: new THREE.Vector2(0.75, 0.75),
      clearcoat: 0.0,
      clearcoatRoughness: 1.0,
      sheen: 0.45,
      sheenRoughness: 0.82,
    };
    mapCache.set(material, bundle);
    return bundle;
  }

  // Unbleached Matte Kraft Archival Board: pressed organic pulp + curved cellulose flecks
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const broad = smoothNoise((x / size) * 14, (y / size) * 14, 14, 37);
      const med = smoothNoise((x / size) * 42, (y / size) * 42, 42, 67);
      const fine = seededNoise(x, y, 31);
      const directionalPress = Math.sin((y / size) * Math.PI * 36 + broad * 4) * 0.05;
      const barkFleck = seededNoise(Math.floor(x / 2), Math.floor(y / 2), 113) > 0.978 ? -0.22 : 0;

      const h = Math.max(0, Math.min(1, broad * 0.42 + med * 0.34 + fine * 0.24 + directionalPress));
      const i = y * size + x;
      height[i] = h;
      albedoTone[i] = 0.88 + (broad - 0.5) * 0.14 + (fine - 0.5) * 0.06 + barkFleck;
    }
  }

  const maps = buildPBRMapsFromHeight(height, albedoTone, size, 1.15, 0.85, 0.98, 2.2, 2.8);
  const bundle: MaterialPBRMaps = {
    ...maps,
    roughness: 0.95,
    metalness: 0.0,
    normalScale: new THREE.Vector2(0.55, 0.55),
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    sheen: 0.12,
    sheenRoughness: 0.95,
  };
  mapCache.set(material, bundle);
  return bundle;
}

/**
 * Generates subtle cold-press cotton-rag archival paper normal and roughness maps
 * applied directly onto the 3D turning and resting diary pages.
 */
export function getPaperMaterialMaps(): PaperPBRMaps {
  if (paperMapCache) return paperMapCache;
  const size = 256;
  const height = new Float32Array(size * size);
  const tone = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tooth = smoothNoise((x / size) * 32, (y / size) * 32, 32, 91);
      const grain = seededNoise(x, y, 127);
      const laidLines = Math.sin((y / size) * Math.PI * 64) * 0.06;
      const i = y * size + x;
      height[i] = Math.max(0, Math.min(1, tooth * 0.55 + grain * 0.39 + laidLines));
      tone[i] = 1.0;
    }
  }

  const { normalMap, roughnessMap, albedoDetailMap } = buildPBRMapsFromHeight(
    height,
    tone,
    size,
    0.45,
    0.92,
    0.99,
    2.5,
    3.2
  );
  albedoDetailMap.dispose();

  paperMapCache = {
    normalMap,
    roughnessMap,
    normalScale: new THREE.Vector2(0.07, 0.07),
  };
  return paperMapCache;
}

/**
 * Generates museum-grade 1024x1024 architectural hardwood plank desk textures:
 * - Light mode: Sunlit Scandinavian Honeyed White Oak planks (rich warm contrast against cream pages & covers)
 * - Dark mode: Candlelit Smoked American Walnut planks (deep espresso-walnut grain with warm satin sheen)
 */
export function getDeskTextures(
  theme: 'light' | 'dark' = 'light',
  maxAnisotropy = 4
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const cached = deskMapCache.get(theme);
  if (cached) return cached;

  const size = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const height = new Float32Array(size * size);

  const plankCount = 6;
  const plankH = size / plankCount;
  const isDark = theme === 'dark';

  // Palette anchors: Warm Honeyed Scandinavian White Oak (Light) vs. Deep Smoked Walnut (Dark)
  const baseR = isDark ? 64 : 190;
  const baseG = isDark ? 48 : 164;
  const baseB = isDark ? 36 : 132;

  const darkRingR = isDark ? 36 : 144;
  const darkRingG = isDark ? 25 : 117;
  const darkRingB = isDark ? 18 : 86;

  for (let y = 0; y < size; y++) {
    const plankIdx = Math.floor(y / plankH);
    const localY = (y - plankIdx * plankH) / plankH; // [0..1] across plank width

    // Subtle per-plank organic shift & staggered horizontal butt-joint seam
    const plankSeed = plankIdx * 17 + (isDark ? 31 : 7);
    const buttJoinX = Math.floor((0.18 + seededNoise(plankIdx, 5, 41) * 0.64) * size);
    const plankToneBase = (seededNoise(plankIdx, 11, 53) - 0.5) * 18;
    const plankFreq = 6.5 + seededNoise(plankIdx, 19, 67) * 5.0;
    const cathedralCenterY = 0.25 + seededNoise(plankIdx, 23, 79) * 0.5;
    const cathedralCenterX = seededNoise(plankIdx, 29, 89) * size;

    // Horizontal micro-bevel V-groove between adjacent planks
    const edgeDistY = Math.min(localY, 1 - localY) * plankH;
    const hSeamMask = edgeDistY < 2.5 ? edgeDistY / 2.5 : 1.0;

    for (let x = 0; x < size; x++) {
      // Staggered vertical end-joint per plank (split into left/right sub-boards)
      const boardHalf = x >= buttJoinX ? 1 : 0;
      const distButt = Math.min(Math.abs(x - buttJoinX), size - Math.abs(x - buttJoinX));
      const vSeamMask = distButt < 1.9 ? distButt / 1.9 : 1.0;
      const seam = Math.min(hSeamMask, vSeamMask);

      const boardSeed = plankSeed + boardHalf * 97;
      const boardShift = boardHalf === 0 ? 0 : (seededNoise(plankIdx, 37, 97) - 0.5) * 12;

      const nx = (x + boardHalf * 211) / size;
      const ny = localY;

      // Elongated wood-fiber turbulence along X (grain runs horizontally across the desk)
      const broadWarp =
        smoothNoise(nx * 3.5, ny * 2.2 + plankIdx * 1.7, 16, boardSeed) * 1.35 +
        smoothNoise(nx * 9, ny * 6 + plankIdx * 3.1, 32, boardSeed + 3) * 0.35;

      // Cathedral growth-ring arches stretched lengthwise along the plank
      const dxC = ((x - cathedralCenterX + size) % size) / size - 0.5;
      const dyC = (ny - cathedralCenterY) * 2.6;
      const radial = Math.sqrt(dxC * dxC * 0.38 + dyC * dyC);
      const ringPhase = (radial * plankFreq + broadWarp * 1.85) * Math.PI * 2;
      const rawRing = Math.sin(ringPhase) * 0.5 + 0.5;
      // Sharpen earlywood/latewood transition for authentic oak/walnut figure
      const latewood = Math.pow(rawRing, isDark ? 1.85 : 2.1);

      // Fine longitudinal wood fibers & open vessel pores
      const fiberStreak = smoothNoise(nx * 18, ny * 64 + plankIdx * 5, 64, boardSeed + 11);
      const microGrain = seededNoise(x, y, boardSeed + 19);
      const vesselPore =
        fiberStreak < 0.22 && microGrain > 0.78 ? -0.32 : (fiberStreak - 0.5) * 0.14;

      // Medullary rays (subtle pale silky flecks characteristic of quartersawn white oak)
      const rayNoise = !isDark
        ? smoothNoise(nx * 44, ny * 6, 48, boardSeed + 27)
        : 0;
      const medullaryRay = !isDark && rayNoise > 0.77 ? (rayNoise - 0.77) * 0.55 : 0;

      // Blend heartwood base & darker latewood ring
      const tRing = Math.max(0, Math.min(1, latewood * 0.74 + (1 - fiberStreak) * 0.26));
      let r = baseR * (1 - tRing) + darkRingR * tRing + plankToneBase + boardShift;
      let g = baseG * (1 - tRing) + darkRingG * tRing + (plankToneBase + boardShift) * 0.88;
      let b = baseB * (1 - tRing) + darkRingB * tRing + (plankToneBase + boardShift) * 0.74;

      // Add subtle medullary ray sheen on white oak, or warm amber pore variation on walnut
      if (medullaryRay > 0) {
        r += medullaryRay * 26;
        g += medullaryRay * 22;
        b += medullaryRay * 15;
      }

      // Darken vessel pores slightly and deepen plank V-grooves for tactile realism
      const poreShade = vesselPore < 0 ? 1 + vesselPore * 0.42 : 1 + vesselPore * 0.16;
      const seamAO = 0.34 + 0.66 * Math.pow(seam, 0.7);
      const microVar = (microGrain - 0.5) * (isDark ? 6 : 7);

      const i = y * size + x;
      const idx = i * 4;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(r * poreShade * seamAO + microVar)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g * poreShade * seamAO + microVar * 0.9)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b * poreShade * seamAO + microVar * 0.8)));
      img.data[idx + 3] = 255;

      // Height map drives crisp micro-bevel seams, latewood relief, and open grain pores
      const woodH =
        0.52 +
        (1 - latewood) * 0.14 +
        (fiberStreak - 0.5) * 0.16 +
        (vesselPore < 0 ? -0.24 : 0) +
        (microGrain - 0.5) * 0.06;
      height[i] = Math.max(0, Math.min(1, woodH * (0.18 + 0.82 * seam)));
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 3.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const { normalMap, roughnessMap } = buildNormalRoughnessFromHeight(
    height,
    size,
    isDark ? 1.35 : 1.15,
    isDark ? 0.44 : 0.56,
    isDark ? 0.84 : 0.88,
    3.2,
    3.2
  );
  normalMap.anisotropy = maxAnisotropy;
  roughnessMap.anisotropy = maxAnisotropy;

  const bundle = { map, normalMap, roughnessMap };
  deskMapCache.set(theme, bundle);
  return bundle;
}

/**
 * Generates an organic dappled botanical tree-leaf shadow light cookie texture.
 * Soft olive/oak branches frame the perimeter while leaving the central reading spread bright and legible.
 */
export function getDappledCanopyTexture(): THREE.CanvasTexture {
  if (canopyShadowCache) return canopyShadowCache;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawSoftLeaf = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    angle: number,
    alpha: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    grad.addColorStop(0, `rgba(38, 28, 18, ${alpha})`);
    grad.addColorStop(0.6, `rgba(42, 31, 20, ${alpha * 0.68})`);
    grad.addColorStop(1, 'rgba(42, 31, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const branches = [
    { x0: -25, y0: 48, x1: 210, y1: 175, count: 15 },
    { x0: 535, y0: 36, x1: 315, y1: 195, count: 14 },
    { x0: -20, y0: 450, x1: 195, y1: 355, count: 13 },
    { x0: 530, y0: 465, x1: 330, y1: 350, count: 12 },
    { x0: 190, y0: -22, x1: 285, y1: 118, count: 10 },
  ];

  branches.forEach((b, bi) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(38, 28, 18, 0.24)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.filter = 'blur(5px)';
    ctx.beginPath();
    ctx.moveTo(b.x0, b.y0);
    ctx.quadraticCurveTo(
      (b.x0 + b.x1) * 0.5,
      (b.y0 + b.y1) * 0.5 + (bi % 2 === 0 ? 22 : -22),
      b.x1,
      b.y1
    );
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < b.count; i++) {
      const t = i / (b.count - 1);
      const jitterX = (seededNoise(bi, i, 101) - 0.5) * 76;
      const jitterY = (seededNoise(bi, i, 202) - 0.5) * 70;
      const lx = b.x0 + (b.x1 - b.x0) * t + jitterX;
      const ly = b.y0 + (b.y1 - b.y0) * t + jitterY;
      const rx = 26 + seededNoise(bi, i, 303) * 32;
      const ry = 12 + seededNoise(bi, i, 404) * 14;
      const ang = seededNoise(bi, i, 505) * Math.PI * 2;
      const alpha = 0.24 + seededNoise(bi, i, 606) * 0.22;
      drawSoftLeaf(lx, ly, rx, ry, ang, alpha);
    }
  });

  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.16,
    size / 2,
    size / 2,
    size * 0.5
  );
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.76, 'rgba(255,255,255,0.88)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  canopyShadowCache = texture;
  return texture;
}

/**
 * Rich, layered rounded-rectangle contact ambient occlusion shadow so hardcover books
 * sit heavily and realistically on the hardwood desk without looking floaty.
 */
export function getContactShadowTexture(): THREE.CanvasTexture {
  if (contactShadowCache) return contactShadowCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Outer soft ambient penumbra
  ctx.save();
  ctx.filter = 'blur(20px)';
  ctx.fillStyle = 'rgba(18, 12, 7, 0.42)';
  ctx.beginPath();
  ctx.roundRect(42, 36, size - 84, size - 72, 24);
  ctx.fill();
  ctx.restore();

  // Tight dark crevice ambient occlusion right beneath the book board perimeter
  ctx.save();
  ctx.filter = 'blur(7px)';
  ctx.fillStyle = 'rgba(12, 8, 4, 0.72)';
  ctx.beginPath();
  ctx.roundRect(54, 48, size - 108, size - 96, 14);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  contactShadowCache = tex;
  return tex;
}

/**
 * High-detail stacked paper signature edge texture with micro-shadows between individual leaves.
 */
export function getPageEdgeTexture(): THREE.CanvasTexture {
  if (pageEdgeTextureCache) return pageEdgeTextureCache;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#EFE8DA';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    // Subtle signature bundle grouping every 16px for real sewn-book authenticity
    const sigGroove = y % 18 === 0 ? -24 : 0;
    const base = 224 + Math.round(seededNoise(y, 1, 77) * 20) + sigGroove;
    ctx.fillStyle = `rgb(${Math.max(170, base)}, ${Math.max(162, base - 7)}, ${Math.max(148, base - 18)})`;
    ctx.fillRect(0, y, 256, 1.5);
  }

  // Subtle horizontal toning across fore-edge
  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, 'rgba(80, 66, 52, 0.1)');
  grad.addColorStop(0.5, 'rgba(255, 250, 240, 0.04)');
  grad.addColorStop(1, 'rgba(80, 66, 52, 0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  pageEdgeTextureCache = tex;
  return tex;
}

/**
 * Woven striped archival cloth headband/tailband texture for realistic spine ends.
 */
export function getHeadbandTexture(): THREE.CanvasTexture {
  if (headbandTextureCache) return headbandTextureCache;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 64; x += 4) {
    ctx.fillStyle = (x / 4) % 2 === 0 ? '#DDD2BE' : '#8B4A38';
    ctx.fillRect(x, 0, 4, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  headbandTextureCache = tex;
  return tex;
}

export interface RibbonPBRMaps {
  albedoDetailMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalScale: THREE.Vector2;
}

let ribbonPBRCache: RibbonPBRMaps | null = null;
let turningPageShadowCache: THREE.CanvasTexture | null = null;

/**
 * High-detail procedural woven grosgrain / satin-twill bookmark ribbon PBR maps.
 * Features fine horizontal silk ribs, subtle herringbone sheen, and woven selvedge borders.
 */
export function getRibbonMaterialMaps(maxAnisotropy = 4): RibbonPBRMaps {
  if (ribbonPBRCache) return ribbonPBRCache;

  const size = 256;
  const height = new Float32Array(size * size);
  const tone = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    // Crisp woven grosgrain horizontal ribs (running across ribbon width X, repeating along length Y)
    const ribPhase = (y / size) * Math.PI * 2 * 56;
    const rib = Math.sin(ribPhase) * 0.5 + 0.5;

    for (let x = 0; x < size; x++) {
      const u = x / (size - 1); // 0 = left ribbon edge, 1 = right ribbon edge
      const distEdge = Math.min(u, 1 - u);

      // Authentic bookbinder's woven selvedge border along both outer edges
      const isSelvedge = distEdge < 0.085;
      const selvedgeSeam = Math.exp(-Math.pow((distEdge - 0.085) / 0.014, 2));

      // Fine silk satin warp thread micro-weave
      const warpPhase = (x / size) * Math.PI * 2 * 38;
      const twill = Math.sin(warpPhase + y * 0.42) * 0.5 + 0.5;
      const microNoise = (seededNoise(x, y, 173) - 0.5) * 0.04;

      // Subtle center sheen crown & darker stitched selvedge edges for 3D tactile depth
      const crown = Math.sin(u * Math.PI);
      const baseH = isSelvedge
        ? 0.62 + Math.sin((y / size) * Math.PI * 2 * 28) * 0.24
        : rib * 0.56 + twill * 0.34 + 0.1;

      const i = y * size + x;
      height[i] = Math.max(0, Math.min(1, baseH - selvedgeSeam * 0.22 + microNoise));
      tone[i] = Math.max(
        0.74,
        Math.min(
          1.05,
          0.86 + crown * 0.14 + (rib - 0.5) * 0.08 - selvedgeSeam * 0.14 + (isSelvedge ? -0.04 : 0)
        )
      );
    }
  }

  const maps = buildPBRMapsFromHeight(height, tone, size, 1.35, 0.36, 0.68, 1, 5.5);
  maps.albedoDetailMap.wrapS = THREE.ClampToEdgeWrapping;
  maps.albedoDetailMap.wrapT = THREE.RepeatWrapping;
  maps.albedoDetailMap.anisotropy = maxAnisotropy;

  maps.normalMap.wrapS = THREE.ClampToEdgeWrapping;
  maps.normalMap.wrapT = THREE.RepeatWrapping;
  maps.normalMap.anisotropy = maxAnisotropy;

  maps.roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  maps.roughnessMap.wrapT = THREE.RepeatWrapping;
  maps.roughnessMap.anisotropy = maxAnisotropy;

  ribbonPBRCache = {
    ...maps,
    normalScale: new THREE.Vector2(0.55, 0.55),
  };
  return ribbonPBRCache;
}

/**
 * Soft directional moving shadow cast onto the resting spread by a turning page leaf.
 */
export function getTurningPageShadowTexture(): THREE.CanvasTexture {
  if (turningPageShadowCache) return turningPageShadowCache;

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Silky soft Gaussian-like horizontal shadow gradient feathered cleanly to 0 well inside edges
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, 'rgba(26, 18, 12, 0)');
  grad.addColorStop(0.14, 'rgba(26, 18, 12, 0.05)');
  grad.addColorStop(0.32, 'rgba(26, 18, 12, 0.20)');
  grad.addColorStop(0.5, 'rgba(26, 18, 12, 0.28)');
  grad.addColorStop(0.68, 'rgba(26, 18, 12, 0.16)');
  grad.addColorStop(0.86, 'rgba(26, 18, 12, 0.04)');
  grad.addColorStop(1, 'rgba(26, 18, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Feather top & bottom margins softly so shadow never shows hard horizontal cutoffs
  ctx.globalCompositeOperation = 'destination-in';
  const vMask = ctx.createLinearGradient(0, 0, 0, h);
  vMask.addColorStop(0, 'rgba(255,255,255,0)');
  vMask.addColorStop(0.16, 'rgba(255,255,255,1)');
  vMask.addColorStop(0.84, 'rgba(255,255,255,1)');
  vMask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vMask;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  turningPageShadowCache = tex;
  return tex;
}

