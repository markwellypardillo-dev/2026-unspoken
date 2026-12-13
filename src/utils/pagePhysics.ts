import * as THREE from 'three';
import type { DiaryBook, DiaryPage } from '../types/diary';

export interface PageBendParams {
  /** 0 = resting flat on right page stack, 1 = resting flat on left page stack */
  turnProgress: number;
  pageWidth: number;
  pageHeight: number;
  /** Base vertical elevation above the cover center (or right stack height when leftBaseY is provided) */
  baseY: number;
  /** Optional left stack elevation so a turning leaf lifts off right stack and lands flush on left stack */
  leftBaseY?: number;
  /** Direction of active turn ('next' lifts bottom-right corner first; 'prev' lifts bottom-left corner first) */
  turnDirection?: 'next' | 'prev';
  /** Subtle extra corner lift when hovering or dragging fore-edge (0..1) */
  hoverCurl?: number;
  /** Tiny normal offset to separate front and back face planes cleanly */
  faceOffset?: number;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Physical paper-weight asymmetric easing curve for automatic page flips (tau in 0..1).
 * Gentle finger-peel acceleration off the stack -> buoyant mid-air sweep -> cushioned settle.
 */
export function evaluatePageTurnEase(tau: number): number {
  const x = Math.max(0, Math.min(1, tau));
  // Smooth C2 asymmetric quintic-sine blend: gentle launch, airy mid-turn, soft landing cushion
  const smoother = x * x * x * (x * (x * 6 - 15) + 10);
  const softLand = 1 - Math.pow(1 - x, 3.15);
  return smoother * 0.72 + softLand * 0.28;
}

/**
 * Pure mathematical curved page-flip vertex solver.
 * Models organic cotton-rag paper weight: spine gutter dip, diagonal corner-first peel,
 * realistic air-cushioned belly arch, ~24° fore-edge flex lag, and seamless stack-to-stack elevation.
 */
export function evaluateCurvedPageVertex(
  u: number,
  v: number,
  params: PageBendParams
): Point3 {
  const t = Math.max(0, Math.min(1, params.turnProgress));
  const hoverCurl = Math.max(0, Math.min(1, params.hoverCurl ?? 0));
  const faceOffset = params.faceOffset ?? 0;

  const smoothT = t * t * (3 - 2 * t);
  const midBell = Math.sin(Math.PI * t);
  const turnSign = params.turnDirection === 'prev' ? -1 : 1;

  // Natural diagonal peel wave: bottom outer corner (v=0) leads top outer corner (v=1) slightly
  const cornerLead = 0.075 * midBell * (1 - v) * Math.pow(u, 1.2) * turnSign;
  // Air-resistance outer-edge lag: spine rotates first, fore-edge trails gracefully then whips softly home
  const lagStrength = 0.165 * midBell * turnSign;
  const localT = Math.max(
    0,
    Math.min(1, smoothT - lagStrength * Math.pow(u, 1.38) + cornerLead)
  );
  const theta = localT * Math.PI;

  const r = u * params.pageWidth;

  // Natural open-book page arch with soft spine dip + air-cushioned belly swell mid-turn
  const restArch = 0.088 * Math.sin(Math.PI * Math.pow(u, 0.72)) * (1 - 0.62 * midBell);
  const bellySwell = 0.175 * midBell * Math.sin(Math.PI * Math.pow(u, 0.85));
  const foreEdgeWave = 0.032 * midBell * Math.sin(Math.PI * 2 * u) * u;

  // Corner peel when hovering the clickable fore-edge
  const cornerWeight = Math.pow(u, 2.2) * Math.pow(1 - v, 1.5);
  const curlAngleBoost = hoverCurl * cornerWeight * 0.36;
  const effectiveTheta = Math.min(Math.PI, theta + curlAngleBoost);

  // Subtle torsional paper twist along height during active flip
  const verticalTwist = 0.052 * midBell * (v - 0.5) * u * turnSign;

  const radialX = Math.cos(effectiveTheta) * r;
  const radialY = Math.sin(effectiveTheta) * r;

  const normalX = -Math.sin(effectiveTheta);
  const normalY = Math.cos(effectiveTheta);

  const archTotal = restArch + bellySwell + foreEdgeWave + hoverCurl * cornerWeight * 0.065;
  const spineDip = -0.028 * Math.exp(-u * 9.0) * (1 - midBell);

  // Smoothly interpolate vertical base elevation from right page stack -> left page stack
  const effectiveBaseY =
    params.leftBaseY !== undefined
      ? params.baseY * (1 - smoothT) + params.leftBaseY * smoothT
      : params.baseY;

  const x = radialX + normalX * (archTotal * 0.24 + faceOffset);
  const y = effectiveBaseY + radialY + archTotal + spineDip + normalY * faceOffset;
  const z = (0.5 - v) * params.pageHeight + verticalTwist;

  return { x, y, z };
}

export function applyCurvedPageDeformation(
  geometry: THREE.BufferGeometry,
  params: PageBendParams,
  isBackFace = false
): void {
  const posAttr = geometry.attributes.position as THREE.BufferAttribute;
  const uvAttr = geometry.attributes.uv as THREE.BufferAttribute;
  const count = posAttr.count;

  const adjustedParams: PageBendParams = {
    ...params,
    faceOffset: isBackFace ? -0.0022 : 0.0022,
  };

  for (let i = 0; i < count; i++) {
    const rawU = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    const u = isBackFace ? 1 - rawU : rawU;
    const pt = evaluateCurvedPageVertex(u, v, adjustedParams);
    posAttr.setXYZ(i, pt.x, pt.y, pt.z);
  }

  posAttr.needsUpdate = true;
  geometry.computeVertexNormals();
}

export interface BookmarkLocation {
  /** Zero-based spread index containing the user's last written page */
  spreadIndex: number;
  /** Which page of that spread holds the end of the user's writing */
  side: 'left' | 'right';
  /** Normalized depth through the book (0.18..0.85) for closed-book vertical stack placement */
  depthRatio: number;
}

function pageHasWrittenContent(page: DiaryPage | undefined): boolean {
  if (!page) return false;
  const hasBody = page.body.trim().length > 0;
  const hasPhotos = page.photos.length > 0;
  const hasHeading =
    page.heading.trim().length > 0 &&
    page.heading.trim().toLowerCase() !== 'untitled reflection';
  return hasBody || hasPhotos || hasHeading;
}

/**
 * Pure helper locating the exact end of what the user has written in a diary
 * so the silk bookmark ribbon naturally rests at their last written page.
 */
export function findLastWrittenBookmarkPosition(book: DiaryBook): BookmarkLocation {
  const spreads = book.spreads;
  const totalSpreads = Math.max(1, spreads.length);

  for (let i = totalSpreads - 1; i >= 0; i--) {
    const sp = spreads[i];
    if (pageHasWrittenContent(sp.right)) {
      const pageIdx = i * 2 + 1;
      const totalPages = totalSpreads * 2;
      const depthRatio = 0.22 + ((pageIdx + 0.5) / totalPages) * 0.62;
      return { spreadIndex: i, side: 'right', depthRatio };
    }
    if (pageHasWrittenContent(sp.left)) {
      const pageIdx = i * 2;
      const totalPages = totalSpreads * 2;
      const depthRatio = 0.22 + ((pageIdx + 0.5) / totalPages) * 0.62;
      return { spreadIndex: i, side: 'left', depthRatio };
    }
  }

  return { spreadIndex: 0, side: 'right', depthRatio: 0.42 };
}

export interface DrapedRibbonOptions {
  /** Centerline control points flowing from anchor -> page/book -> desk tail */
  points: THREE.Vector3[];
  /** Ribbon width in world units (e.g. 0.068) */
  width: number;
  /** Number of lengthwise subdivisions along the curve */
  lengthSegments?: number;
  /** Number of crosswise subdivisions (even >= 4 so swallowtail center notch is crisp) */
  widthSegments?: number;
  /** Depth of the classic bookbinder's inverted-V swallowtail notch at the trailing tip */
  notchDepth?: number;
  /** Subtle crosswise silk arch height */
  camber?: number;
  /** Optional gentle lengthwise roll/twist along the ribbon in radians */
  endTwist?: number;
}

/**
 * Builds a realistic, flat woven silk bookmark ribbon BufferGeometry along an arbitrary 3D curve,
 * complete with cross-width fabric camber, organic drape, and a classic bookbinder's V-notch swallowtail tip.
 */
export function createDrapedRibbonGeometry(options: DrapedRibbonOptions): THREE.BufferGeometry {
  const {
    points,
    width,
    lengthSegments = 36,
    widthSegments = 6,
    notchDepth = 0.065,
    camber = 0.004,
    endTwist = 0.08,
  } = options;

  const cols = Math.max(4, widthSegments % 2 === 0 ? widthSegments : widthSegments + 1);
  const rows = Math.max(8, lengthSegments);

  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const totalLen = Math.max(0.05, curve.getLength());
  const notchRatio = Math.min(0.24, notchDepth / totalLen);

  const vertCount = (rows + 1) * (cols + 1);
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  const worldUp = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const sideVec = new THREE.Vector3();
  const normalVec = new THREE.Vector3();
  const centerPt = new THREE.Vector3();

  for (let r = 0; r <= rows; r++) {
    const tBase = r / rows;

    for (let c = 0; c <= cols; c++) {
      const u = c / cols; // 0..1 across width
      const centered = u - 0.5; // -0.5..+0.5
      // Swallowtail V-cut pull-back strongest at center (u=0.5) near the trailing tip (tBase=1)
      const tipMask = Math.pow(tBase, 5);
      const vCutFactor = 1 - Math.abs(centered * 2); // 1 at center, 0 at outer ribbon edges
      const tSample = Math.max(0, Math.min(1, tBase - tipMask * notchRatio * vCutFactor));

      curve.getPointAt(tSample, centerPt);
      curve.getTangentAt(tSample, tangent).normalize();

      // Build stable ribbon frame aligned to desk/page upward normal
      sideVec.crossVectors(worldUp, tangent);
      if (sideVec.lengthSq() < 1e-5) {
        sideVec.set(1, 0, 0);
      } else {
        sideVec.normalize();
      }
      normalVec.crossVectors(tangent, sideVec).normalize();
      if (normalVec.y < 0) {
        normalVec.negate();
        sideVec.negate();
      }

      // Gentle organic twist as the silk ribbon relaxes onto the desk
      const twist = endTwist * Math.sin(tSample * Math.PI * 1.15);
      const cosTw = Math.cos(twist);
      const sinTw = Math.sin(twist);

      const effSideX = sideVec.x * cosTw + normalVec.x * sinTw;
      const effSideY = sideVec.y * cosTw + normalVec.y * sinTw;
      const effSideZ = sideVec.z * cosTw + normalVec.z * sinTw;

      const effNormX = normalVec.x * cosTw - sideVec.x * sinTw;
      const effNormY = normalVec.y * cosTw - sideVec.y * sinTw;
      const effNormZ = normalVec.z * cosTw - sideVec.z * sinTw;

      // Subtle silk camber crown + tiny width taper right inside the spine pinch
      const widthScale = 0.92 + 0.08 * Math.min(1, tSample * 4);
      const halfSpan = centered * width * widthScale;
      const archLift = Math.sin(u * Math.PI) * camber;

      const idx = r * (cols + 1) + c;
      positions[idx * 3] = centerPt.x + effSideX * halfSpan + effNormX * archLift;
      positions[idx * 3 + 1] = centerPt.y + effSideY * halfSpan + effNormY * archLift;
      positions[idx * 3 + 2] = centerPt.z + effSideZ * halfSpan + effNormZ * archLift;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = tSample * (totalLen / Math.max(0.04, width * 2.2));
    }
  }

  const indices: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = (r + 1) * (cols + 1) + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export {
  WALL_BOOKS_PER_PAGE,
  paginateWallBooks,
  type PaginatedWallResult,
} from './wallPagination';
import { WALL_BOOKS_PER_PAGE } from './wallPagination';

/**
 * Pure helper computing balanced 3D wall desk layout for both Portrait phones (2x3)
 * and Landscape desktops (3x2), keeping at most 6 books symmetrically framed.
 */
export function computeWallBookLayout(
  count: number,
  isPortrait: boolean
): { pos: [number, number, number]; rotY: number }[] {
  const layouts: { pos: [number, number, number]; rotY: number }[] = [];
  const safeCount = Math.max(0, Math.min(WALL_BOOKS_PER_PAGE, count));
  const cols = isPortrait
    ? Math.min(2, Math.max(1, safeCount))
    : Math.min(3, Math.max(1, safeCount));
  const rows = Math.max(1, Math.ceil(safeCount / cols));
  const gapX = isPortrait ? 1.38 : 1.66;
  const gapZ = isPortrait ? 1.82 : 2.12;

  for (let i = 0; i < safeCount; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const rowCount = row === rows - 1 ? safeCount - row * cols : cols;
    const x = (col - (rowCount - 1) / 2) * gapX;
    const z = (row - (rows - 1) / 2) * gapZ + (isPortrait ? -0.18 : -0.16);
    const rotY = ((i % 3) - 1) * 0.036 + (row % 2 === 0 ? 0.014 : -0.014);
    layouts.push({ pos: [x, 0.01, z], rotY });
  }
  return layouts;
}

