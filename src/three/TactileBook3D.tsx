import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { easing } from 'maath';
import * as THREE from 'three';
import type { DiaryBook, DiaryPage } from '../types/diary';
import {
  applyCurvedPageDeformation,
  createDrapedRibbonGeometry,
  evaluateCurvedPageVertex,
  evaluatePageTurnEase,
  findLastWrittenBookmarkPosition,
} from '../utils/pagePhysics';
import { getOrBuildCoverTexture, getOrBuildPageTexture } from './pageTextureManager';
import {
  getContactShadowTexture,
  getCoverMaterialMaps,
  getHeadbandTexture,
  getPageEdgeTexture,
  getPaperMaterialMaps,
  getRibbonMaterialMaps,
  getTurningPageShadowTexture,
} from './proceduralTextures';
import { detectSoftwareWebGL } from './webglCapabilities';

const PAGE_W = 1.62;
const PAGE_H = 2.16;
const COVER_W = 1.72;
const COVER_H = 2.28;
const COVER_THICKNESS = 0.05;
const SPINE_WIDTH = 0.22;
const SEG_X = 36;
const SEG_Y = 16;

/**
 * Picks a rich archival woven-silk ribbon color harmonized with each book's cover palette.
 */
function resolveSilkRibbonColor(coverHex: string): string {
  const hex = coverHex.toLowerCase();
  if (hex.includes('2b3a31') || hex.includes('3e4a3d')) return '#B88D56'; // antique ochre gold on deep pine
  if (hex.includes('51282f')) return '#C89B63'; // champagne bronze on oxblood plum
  if (hex.includes('c2b6a1') || hex.includes('b59e84')) return '#7D3B2E'; // heritage burgundy on raw kraft
  if (hex.includes('2c3845') || hex.includes('1f2f3b')) return '#9E4A3A'; // warm Venetian red on dusk slate
  if (hex.includes('5a3a2b') || hex.includes('6d3b2a')) return '#2E4A3E'; // forest silk on saddle umber
  if (hex.includes('2e2634')) return '#C49A6C'; // antique satin gold on midnight plum
  return '#8C3F31'; // classic bookbinder crimson-terracotta
}

/**
 * Builds a subtly beveled hardcover board geometry (ExtrudeGeometry) lying flat in the X-Z plane
 * so book covers have handcrafted rounded corners and tactile edge bevels.
 */
function createBeveledBoardGeometry(w: number, h: number, thickness: number, radius = 0.05): THREE.BufferGeometry {
  const hw = w / 2;
  const hh = h / 2;
  const r = Math.min(radius, hw * 0.4, hh * 0.4);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const bevel = Math.min(0.014, thickness * 0.32);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.004, thickness - bevel * 2),
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });

  // Orient flat in X-Z plane and center vertically around Y = 0
  geom.rotateX(-Math.PI / 2);
  geom.center();

  // Normalize UVs into [0, 1] across X and Z so cover textures map cleanly
  const pos = geom.attributes.position as THREE.BufferAttribute;
  const uv = geom.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uv.setXY(i, (x + hw) / w, 1 - (z + hh) / h);
  }
  uv.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

export interface OpenBook3DProps {
  book: DiaryBook;
  spreadIndex: number;
  flipSignal: { id: number; direction: 'next' | 'prev' } | null;
  onFlipComplete: (nextSpreadIndex: number) => void;
  onRequestFlip: (direction: 'next' | 'prev') => void;
  onAnimationActive?: (active: boolean) => void;
}

interface ActiveFlipMeta {
  direction: 'next' | 'prev';
  fromSpread: number;
  toSpread: number;
}

export const OpenBook3D: React.FC<OpenBook3DProps> = React.memo(({
  book,
  spreadIndex,
  flipSignal,
  onFlipComplete,
  onRequestFlip,
  onAnimationActive,
}) => {
  const { gl, invalidate } = useThree();
  const maxAnisotropy = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);

  const coverPBR = useMemo(() => getCoverMaterialMaps(book.coverMaterial), [book.coverMaterial]);
  const paperPBR = useMemo(() => getPaperMaterialMaps(), []);
  const ribbonPBR = useMemo(() => getRibbonMaterialMaps(maxAnisotropy), [maxAnisotropy]);
  const pageEdgeTex = useMemo(() => getPageEdgeTexture(), []);
  const headbandTex = useMemo(() => getHeadbandTexture(), []);
  const contactShadowTex = useMemo(() => getContactShadowTexture(), []);
  const turnShadowTex = useMemo(() => getTurningPageShadowTexture(), []);

  const totalSpreads = Math.max(1, book.spreads.length);
  const clampedSpread = Math.max(0, Math.min(totalSpreads - 1, spreadIndex));

  // Explicit React state for active turn so underlying revealed pages swap on frame 0 (zero pop on landing!)
  const [activeFlip, setActiveFlip] = useState<ActiveFlipMeta | null>(null);

  const coverBoardGeom = useMemo(
    () => createBeveledBoardGeometry(COVER_W, COVER_H, COVER_THICKNESS, 0.045),
    []
  );
  const leftRestGeom = useMemo(() => new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Y), []);
  const rightRestGeom = useMemo(() => new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Y), []);
  const turnFrontGeom = useMemo(() => new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Y), []);
  const turnBackGeom = useMemo(() => new THREE.PlaneGeometry(PAGE_W, PAGE_H, SEG_X, SEG_Y), []);

  useEffect(() => {
    return () => {
      coverBoardGeom.dispose();
      leftRestGeom.dispose();
      rightRestGeom.dispose();
      turnFrontGeom.dispose();
      turnBackGeom.dispose();
    };
  }, [coverBoardGeom, leftRestGeom, rightRestGeom, turnFrontGeom, turnBackGeom]);

  const animState = useRef<{
    turning: boolean;
    direction: 'next' | 'prev';
    tau: number;
    duration: number;
    progress: number;
    targetProgress: number;
    targetSpreadIndex: number;
    hoverRight: number;
    hoverLeft: number;
    dragging: boolean;
    dragStartX: number;
    lastSignalId: number;
    ribbonBreeze: number;
  }>({
    turning: false,
    direction: 'next',
    tau: 0,
    duration: 0.78,
    progress: 0,
    targetProgress: 0,
    targetSpreadIndex: clampedSpread,
    hoverRight: 0,
    hoverLeft: 0,
    dragging: false,
    dragStartX: 0,
    lastSignalId: 0,
    ribbonBreeze: 0,
  });

  const turningGroupRef = useRef<THREE.Group>(null);
  const turnShadowRef = useRef<THREE.Mesh>(null);
  const turnShadowMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const ribbonGroupRef = useRef<THREE.Group>(null);
  const rightHoverTargetRef = useRef(0);
  const leftHoverTargetRef = useRef(0);
  const lastReportedAnimRef = useRef<boolean | null>(null);

  // Reset active turn cleanly if the user switches to a different book
  useEffect(() => {
    animState.current.turning = false;
    animState.current.dragging = false;
    setActiveFlip(null);
    if (turningGroupRef.current) turningGroupRef.current.visible = false;
    if (turnShadowRef.current) turnShadowRef.current.visible = false;
  }, [book.id]);

  // Trigger physical paper-weight flip animation when flipSignal fires
  useEffect(() => {
    if (!flipSignal || flipSignal.id === animState.current.lastSignalId) return;
    animState.current.lastSignalId = flipSignal.id;

    if (flipSignal.direction === 'next' && clampedSpread < totalSpreads - 1) {
      const toSpread = clampedSpread + 1;
      animState.current.turning = true;
      animState.current.dragging = false;
      animState.current.direction = 'next';
      animState.current.tau = 0;
      animState.current.duration = isSoftwareGl ? 0.36 : 0.76;
      animState.current.progress = 0;
      animState.current.targetProgress = 1;
      animState.current.targetSpreadIndex = toSpread;
      animState.current.ribbonBreeze = 1;
      setActiveFlip({ direction: 'next', fromSpread: clampedSpread, toSpread });
      onAnimationActive?.(true);
      invalidate();
    } else if (flipSignal.direction === 'prev' && clampedSpread > 0) {
      const toSpread = clampedSpread - 1;
      animState.current.turning = true;
      animState.current.dragging = false;
      animState.current.direction = 'prev';
      animState.current.tau = 0;
      animState.current.duration = isSoftwareGl ? 0.36 : 0.76;
      animState.current.progress = 1;
      animState.current.targetProgress = 0;
      animState.current.targetSpreadIndex = toSpread;
      animState.current.ribbonBreeze = -1;
      setActiveFlip({ direction: 'prev', fromSpread: clampedSpread, toSpread });
      onAnimationActive?.(true);
      invalidate();
    }
  }, [flipSignal, clampedSpread, totalSpreads, isSoftwareGl, invalidate, onAnimationActive]);

  const effectiveBaseSpreadIdx = activeFlip ? activeFlip.fromSpread : clampedSpread;
  const currentSpread = book.spreads[Math.min(totalSpreads - 1, effectiveBaseSpreadIdx)];
  const nextSpread = book.spreads[Math.min(totalSpreads - 1, effectiveBaseSpreadIdx + 1)];
  const prevSpread = book.spreads[Math.max(0, effectiveBaseSpreadIdx - 1)];

  const isTurningNext = activeFlip?.direction === 'next';
  const isTurningPrev = activeFlip?.direction === 'prev';

  // Immediately expose the destination page underneath the turning leaf on frame 0!
  const baseLeftPage: DiaryPage = isTurningPrev ? prevSpread.left : currentSpread.left;
  const baseRightPage: DiaryPage = isTurningNext ? nextSpread.right : currentSpread.right;

  const turnFrontPage: DiaryPage = isTurningPrev ? prevSpread.right : currentSpread.right;
  const turnBackPage: DiaryPage = isTurningPrev ? currentSpread.left : nextSpread.left;

  const baseLeftNum = (isTurningPrev ? Math.max(0, effectiveBaseSpreadIdx - 1) : effectiveBaseSpreadIdx) * 2 + 1;
  const baseRightNum = (isTurningNext ? Math.min(totalSpreads - 1, effectiveBaseSpreadIdx + 1) : effectiveBaseSpreadIdx) * 2 + 2;
  const turnFrontNum = (isTurningPrev ? Math.max(0, effectiveBaseSpreadIdx - 1) : effectiveBaseSpreadIdx) * 2 + 2;
  const turnBackNum =
    (isTurningPrev ? effectiveBaseSpreadIdx : Math.min(totalSpreads - 1, effectiveBaseSpreadIdx + 1)) * 2 + 1;

  const onImgReady = () => invalidate();

  const leftTex = useMemo(
    () => getOrBuildPageTexture(baseLeftPage, 'left', baseLeftNum, maxAnisotropy, onImgReady),
    [baseLeftPage, baseLeftNum, maxAnisotropy]
  );
  const rightTex = useMemo(
    () => getOrBuildPageTexture(baseRightPage, 'right', baseRightNum, maxAnisotropy, onImgReady),
    [baseRightPage, baseRightNum, maxAnisotropy]
  );
  const turnFrontTex = useMemo(
    () => getOrBuildPageTexture(turnFrontPage, 'right', turnFrontNum, maxAnisotropy, onImgReady),
    [turnFrontPage, turnFrontNum, maxAnisotropy]
  );
  const turnBackTex = useMemo(
    () => getOrBuildPageTexture(turnBackPage, 'left', turnBackNum, maxAnisotropy, onImgReady),
    [turnBackPage, turnBackNum, maxAnisotropy]
  );

  const leftRatio = (clampedSpread + 1) / (totalSpreads + 1);
  const rightRatio = 1 - leftRatio;
  const leftStackH = 0.06 + leftRatio * 0.088;
  const rightStackH = 0.06 + rightRatio * 0.088;
  const leftSurfaceY = leftStackH + COVER_THICKNESS + 0.005;
  const rightSurfaceY = rightStackH + COVER_THICKNESS + 0.005;

  // Locate the user's last written page so the woven silk bookmark naturally rests there!
  const bookmarkLoc = useMemo(() => findLastWrittenBookmarkPosition(book), [book]);
  const ribbonColor = useMemo(() => resolveSilkRibbonColor(book.coverColor), [book.coverColor]);

  // Build authentic draped silk ribbon geometry placed at the user's last written page
  const openRibbonGeom = useMemo(() => {
    const isOnBookmarkedSpread = clampedSpread === bookmarkLoc.spreadIndex;

    if (isOnBookmarkedSpread) {
      // Drape directly from the top spine headband across the curved surface of the last written page,
      // hugging the inner margin / lower corner so text stays legible, then cascading onto the wooden desk!
      const onRight = bookmarkLoc.side === 'right';
      const pageBaseY = onRight ? rightSurfaceY : leftSurfaceY;
      const turnProg = onRight ? 0 : 1;

      const samplePagePt = (u: number, v: number, lift = 0.011) => {
        const pt = evaluateCurvedPageVertex(u, v, {
          turnProgress: turnProg,
          pageWidth: PAGE_W,
          pageHeight: PAGE_H,
          baseY: pageBaseY,
        });
        return new THREE.Vector3(pt.x, pt.y + lift, pt.z);
      };

      const sign = onRight ? 1 : -1;
      const pts: THREE.Vector3[] = [
        // Anchored beneath top spine headband
        new THREE.Vector3(sign * 0.012, COVER_THICKNESS + 0.052, -PAGE_H / 2 + 0.02),
        // Stays tucked cleanly inside the inner archival spine gutter (never overlapping body text)
        samplePagePt(0.022, 0.92, 0.014),
        samplePagePt(0.036, 0.66, 0.013),
        samplePagePt(0.052, 0.42, 0.013),
        // Sweeps organically across the open lower paper below the written entry
        samplePagePt(0.145, 0.18, 0.015),
        samplePagePt(0.26, 0.048, 0.017),
        samplePagePt(0.31, 0.004, 0.021),
        // Crests cleanly over the bottom paper lip before cascading down onto the desk
        new THREE.Vector3(sign * (0.345 * PAGE_W), pageBaseY + 0.05, PAGE_H / 2 + 0.042),
        new THREE.Vector3(sign * (0.38 * PAGE_W), pageBaseY * 0.58, PAGE_H / 2 + 0.115),
        new THREE.Vector3(sign * (0.41 * PAGE_W), COVER_THICKNESS * 0.46, PAGE_H / 2 + 0.205),
        // Relaxes onto the sunlit hardwood desk in a gentle S-wave ending in a crisp swallowtail V-cut
        new THREE.Vector3(sign * (0.435 * PAGE_W), 0.012, PAGE_H / 2 + 0.36),
        new THREE.Vector3(sign * (0.418 * PAGE_W), 0.01, PAGE_H / 2 + 0.52),
        new THREE.Vector3(sign * (0.455 * PAGE_W), 0.009, PAGE_H / 2 + 0.69),
      ];

      return createDrapedRibbonGeometry({
        points: pts,
        width: 0.06,
        lengthSegments: 50,
        widthSegments: 6,
        notchDepth: 0.092,
        camber: 0.0042,
        endTwist: sign * 0.06,
      });
    }

    // Bookmarked page is further ahead (tucked inside right stack) or behind (tucked inside left stack)
    const tuckedRight = bookmarkLoc.spreadIndex > clampedSpread;
    const sign = tuckedRight ? 1 : -1;
    const stackH = tuckedRight ? rightStackH : leftStackH;
    const exitY = COVER_THICKNESS + stackH * 0.48;

    const pts: THREE.Vector3[] = [
      new THREE.Vector3(sign * 0.32, exitY, PAGE_H / 2 - 0.14),
      new THREE.Vector3(sign * 0.36, exitY, PAGE_H / 2 - 0.01),
      new THREE.Vector3(sign * 0.41, exitY * 0.62, PAGE_H / 2 + 0.085),
      new THREE.Vector3(sign * 0.46, 0.022, PAGE_H / 2 + 0.21),
      new THREE.Vector3(sign * 0.44, 0.011, PAGE_H / 2 + 0.39),
      new THREE.Vector3(sign * 0.48, 0.009, PAGE_H / 2 + 0.59),
    ];

    return createDrapedRibbonGeometry({
      points: pts,
      width: 0.078,
      lengthSegments: 30,
      widthSegments: 6,
      notchDepth: 0.102,
      camber: 0.0042,
      endTwist: sign * 0.065,
    });
  }, [clampedSpread, bookmarkLoc, leftSurfaceY, rightSurfaceY, leftStackH, rightStackH]);

  useEffect(() => () => openRibbonGeom.dispose(), [openRibbonGeom]);

  useEffect(() => {
    applyCurvedPageDeformation(
      leftRestGeom,
      {
        turnProgress: 1,
        pageWidth: PAGE_W,
        pageHeight: PAGE_H,
        baseY: leftSurfaceY,
        hoverCurl: 0,
      },
      true
    );
    applyCurvedPageDeformation(
      rightRestGeom,
      {
        turnProgress: 0,
        pageWidth: PAGE_W,
        pageHeight: PAGE_H,
        baseY: rightSurfaceY,
        hoverCurl: 0,
      },
      false
    );
    invalidate();
  }, [leftRestGeom, rightRestGeom, leftSurfaceY, rightSurfaceY, clampedSpread, invalidate]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(0.06, rawDelta);
    const st = animState.current;
    let needsMoreFrames = false;

    const prevHR = st.hoverRight;
    const prevHL = st.hoverLeft;
    st.hoverRight = THREE.MathUtils.damp(st.hoverRight, rightHoverTargetRef.current, 11, dt);
    st.hoverLeft = THREE.MathUtils.damp(st.hoverLeft, leftHoverTargetRef.current, 11, dt);

    if (Math.abs(st.hoverRight - prevHR) > 0.0008) {
      applyCurvedPageDeformation(
        rightRestGeom,
        {
          turnProgress: 0,
          pageWidth: PAGE_W,
          pageHeight: PAGE_H,
          baseY: rightSurfaceY,
          hoverCurl: st.hoverRight,
        },
        false
      );
      needsMoreFrames = true;
    }

    if (Math.abs(st.hoverLeft - prevHL) > 0.0008) {
      applyCurvedPageDeformation(
        leftRestGeom,
        {
          turnProgress: 1,
          pageWidth: PAGE_W,
          pageHeight: PAGE_H,
          baseY: leftSurfaceY,
          hoverCurl: st.hoverLeft,
        },
        true
      );
      needsMoreFrames = true;
    }

    // Gentle living silk ribbon breeze response when a page flips nearby
    if (ribbonGroupRef.current) {
      st.ribbonBreeze = THREE.MathUtils.damp(st.ribbonBreeze, 0, 3.6, dt);
      const t = clock.elapsedTime;
      const sway =
        st.ribbonBreeze * Math.sin(t * 9.5) * 0.022 +
        (!isSoftwareGl ? Math.sin(t * 1.1) * 0.0025 : 0);
      ribbonGroupRef.current.rotation.y = sway;
      if (Math.abs(st.ribbonBreeze) > 0.015) needsMoreFrames = true;
    }

    if (st.turning || st.dragging) {
      if (turningGroupRef.current) {
        turningGroupRef.current.visible = true;
      }

      let finished = false;
      if (!st.dragging) {
        st.tau = Math.min(1, st.tau + dt / st.duration);
        const eased = evaluatePageTurnEase(st.tau);
        if (st.targetProgress > 0.5) {
          st.progress = eased;
        } else {
          st.progress = 1 - eased;
        }
        if (st.tau >= 1) {
          st.progress = st.targetProgress;
          finished = true;
        }
      }

      const turnParams = {
        turnProgress: st.progress,
        pageWidth: PAGE_W,
        pageHeight: PAGE_H,
        baseY: rightSurfaceY + 0.007,
        leftBaseY: leftSurfaceY + 0.007,
        turnDirection: st.direction,
      } as const;

      applyCurvedPageDeformation(turnFrontGeom, turnParams, false);
      applyCurvedPageDeformation(turnBackGeom, turnParams, true);

      // Animate dynamic cast shadow sweeping softly underneath the airborne turning leaf
      if (turnShadowRef.current && turnShadowMatRef.current) {
        const bell = Math.sin(Math.PI * st.progress);
        turnShadowRef.current.visible = bell > 0.03;
        const shadowX = Math.cos(st.progress * Math.PI) * PAGE_W * 0.42;
        turnShadowRef.current.position.x = shadowX;
        turnShadowRef.current.scale.x = 0.58 + bell * 0.52;
        turnShadowMatRef.current.opacity = bell * 0.52;
      }

      needsMoreFrames = true;

      if (finished) {
        st.turning = false;
        if (turningGroupRef.current) {
          turningGroupRef.current.visible = false;
        }
        if (turnShadowRef.current) {
          turnShadowRef.current.visible = false;
        }
        setActiveFlip(null);
        onAnimationActive?.(false);
        onFlipComplete(st.targetSpreadIndex);
      }
    } else {
      if (turningGroupRef.current && turningGroupRef.current.visible) {
        turningGroupRef.current.visible = false;
      }
      if (turnShadowRef.current && turnShadowRef.current.visible) {
        turnShadowRef.current.visible = false;
      }
    }

    if (lastReportedAnimRef.current !== needsMoreFrames) {
      lastReportedAnimRef.current = needsMoreFrames;
      onAnimationActive?.(needsMoreFrames);
    }
  });

  const handlePagePointerDown = (side: 'left' | 'right', e: ThreeEvent<PointerEvent>) => {
    // Only use 3D pointer drag on desktop/mouse; on narrow touch screens, swipe handler manages page/spread navigation cleanly
    if (e.pointerType === 'touch') return;
    e.stopPropagation();
    const canTurn =
      (side === 'right' && clampedSpread < totalSpreads - 1) ||
      (side === 'left' && clampedSpread > 0);
    if (!canTurn || animState.current.turning) return;

    const dir: 'next' | 'prev' = side === 'right' ? 'next' : 'prev';
    const toSpread = dir === 'next' ? clampedSpread + 1 : clampedSpread - 1;

    animState.current.dragging = true;
    animState.current.dragStartX = e.clientX;
    animState.current.direction = dir;
    animState.current.progress = dir === 'next' ? 0.02 : 0.98;
    animState.current.targetSpreadIndex = toSpread;
    setActiveFlip({ direction: dir, fromSpread: clampedSpread, toSpread });
    onAnimationActive?.(true);
    invalidate();
  };

  const handleGlobalPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!animState.current.dragging) return;
    const dx = e.clientX - animState.current.dragStartX;
    if (animState.current.direction === 'next') {
      animState.current.progress = Math.max(0.02, Math.min(0.98, -dx / 260));
    } else {
      animState.current.progress = Math.max(0.02, Math.min(0.98, 1 - dx / 260));
    }
    invalidate();
  };

  const handleGlobalPointerUp = (e: ThreeEvent<PointerEvent>) => {
    if (!animState.current.dragging) return;
    const dx = Math.abs(e.clientX - animState.current.dragStartX);
    animState.current.dragging = false;

    if (dx < 14) {
      setActiveFlip(null);
      onRequestFlip(animState.current.direction);
      return;
    }

    const p = animState.current.progress;
    const baseDur = isSoftwareGl ? 0.34 : 0.56;
    if (animState.current.direction === 'next') {
      if (p > 0.3) {
        animState.current.turning = true;
        animState.current.targetProgress = 1;
        animState.current.tau = p;
        animState.current.duration = baseDur;
        animState.current.ribbonBreeze = 0.8;
      } else {
        animState.current.turning = true;
        animState.current.targetProgress = 0;
        animState.current.tau = 1 - p;
        animState.current.duration = baseDur * 0.7;
        animState.current.targetSpreadIndex = clampedSpread;
      }
    } else {
      if (p < 0.7) {
        animState.current.turning = true;
        animState.current.targetProgress = 0;
        animState.current.tau = 1 - p;
        animState.current.duration = baseDur;
        animState.current.ribbonBreeze = -0.8;
      } else {
        animState.current.turning = true;
        animState.current.targetProgress = 1;
        animState.current.tau = p;
        animState.current.duration = baseDur * 0.7;
        animState.current.targetSpreadIndex = clampedSpread;
      }
    }
    invalidate();
  };

  return (
    <group
      position={[0, 0.02, 0]}
      onPointerMove={handleGlobalPointerMove}
      onPointerUp={handleGlobalPointerUp}
      onPointerLeave={handleGlobalPointerUp}
    >
      {/* Grounded Contact Shadow Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.008, 0.04]} renderOrder={1}>
        <planeGeometry args={[COVER_W * 2.52, COVER_H * 1.44]} />
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={0.78}
          depthWrite={false}
        />
      </mesh>

      {/* Left Beveled Hardcover Board */}
      <mesh
        geometry={coverBoardGeom}
        position={[-(COVER_W / 2 + SPINE_WIDTH * 0.28), COVER_THICKNESS / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={book.coverColor}
          map={coverPBR.albedoDetailMap}
          normalMap={coverPBR.normalMap}
          normalScale={coverPBR.normalScale}
          roughnessMap={coverPBR.roughnessMap}
          roughness={coverPBR.roughness}
          metalness={coverPBR.metalness}
          clearcoat={coverPBR.clearcoat}
          clearcoatRoughness={coverPBR.clearcoatRoughness}
          sheen={coverPBR.sheen}
          sheenRoughness={coverPBR.sheenRoughness}
        />
      </mesh>

      {/* Right Beveled Hardcover Board */}
      <mesh
        geometry={coverBoardGeom}
        position={[COVER_W / 2 + SPINE_WIDTH * 0.28, COVER_THICKNESS / 2, 0]}
        castShadow
        receiveShadow
      >
        <meshPhysicalMaterial
          color={book.coverColor}
          map={coverPBR.albedoDetailMap}
          normalMap={coverPBR.normalMap}
          normalScale={coverPBR.normalScale}
          roughnessMap={coverPBR.roughnessMap}
          roughness={coverPBR.roughness}
          metalness={coverPBR.metalness}
          clearcoat={coverPBR.clearcoat}
          clearcoatRoughness={coverPBR.clearcoatRoughness}
          sheen={coverPBR.sheen}
          sheenRoughness={coverPBR.sheenRoughness}
        />
      </mesh>

      {/* Archival Endpaper Lining Strips Inside Cover Margins */}
      <mesh position={[-(COVER_W / 2 + SPINE_WIDTH * 0.24), COVER_THICKNESS + 0.002, 0]}>
        <boxGeometry args={[COVER_W - 0.08, 0.004, COVER_H - 0.08]} />
        <meshStandardMaterial color="#E7DFCF" roughness={0.94} />
      </mesh>
      <mesh position={[COVER_W / 2 + SPINE_WIDTH * 0.24, COVER_THICKNESS + 0.002, 0]}>
        <boxGeometry args={[COVER_W - 0.08, 0.004, COVER_H - 0.08]} />
        <meshStandardMaterial color="#E7DFCF" roughness={0.94} />
      </mesh>

      {/* Flexible Spine Bridge */}
      <mesh position={[0, COVER_THICKNESS * 0.44, 0]} castShadow receiveShadow>
        <boxGeometry args={[SPINE_WIDTH * 1.16, COVER_THICKNESS * 0.9, COVER_H]} />
        <meshPhysicalMaterial
          color={book.coverColor}
          map={coverPBR.albedoDetailMap}
          normalMap={coverPBR.normalMap}
          normalScale={coverPBR.normalScale}
          roughnessMap={coverPBR.roughnessMap}
          roughness={coverPBR.roughness}
          metalness={coverPBR.metalness}
          clearcoat={coverPBR.clearcoat}
          sheen={coverPBR.sheen}
        />
      </mesh>

      {/* Woven Striped Headband & Tailband Cloth at Spine Ends */}
      <mesh position={[0, COVER_THICKNESS + 0.022, -PAGE_H / 2 + 0.014]}>
        <boxGeometry args={[0.17, 0.036, 0.034]} />
        <meshStandardMaterial map={headbandTex} roughness={0.85} />
      </mesh>
      <mesh position={[0, COVER_THICKNESS + 0.022, PAGE_H / 2 - 0.014]}>
        <boxGeometry args={[0.17, 0.036, 0.034]} />
        <meshStandardMaterial map={headbandTex} roughness={0.85} />
      </mesh>

      {/* Left Layered Page-Block Stack */}
      <mesh
        position={[-(PAGE_W / 2 + 0.015), COVER_THICKNESS + leftStackH / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[PAGE_W - 0.01, leftStackH, PAGE_H - 0.01]} />
        <meshStandardMaterial map={pageEdgeTex} color="#FAF5EB" roughness={0.92} metalness={0} />
      </mesh>

      {/* Right Layered Page-Block Stack */}
      <mesh
        position={[PAGE_W / 2 + 0.015, COVER_THICKNESS + rightStackH / 2, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[PAGE_W - 0.01, rightStackH, PAGE_H - 0.01]} />
        <meshStandardMaterial map={pageEdgeTex} color="#FAF5EB" roughness={0.92} metalness={0} />
      </mesh>

      {/* Left Resting Curved Page with Cotton-Rag Paper Normal & Roughness Maps */}
      <mesh
        geometry={leftRestGeom}
        receiveShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          if (clampedSpread > 0) {
            leftHoverTargetRef.current = 0.7;
            document.body.style.cursor = 'pointer';
            invalidate();
          }
        }}
        onPointerOut={() => {
          leftHoverTargetRef.current = 0;
          document.body.style.cursor = 'default';
          invalidate();
        }}
        onPointerDown={(e) => handlePagePointerDown('left', e)}
      >
        <meshStandardMaterial
          map={leftTex}
          emissive="#FFFDF8"
          emissiveMap={leftTex}
          emissiveIntensity={0.28}
          normalMap={paperPBR.normalMap}
          normalScale={paperPBR.normalScale}
          roughnessMap={paperPBR.roughnessMap}
          color="#FFFFFF"
          roughness={0.98}
          metalness={0}
          envMapIntensity={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Right Resting Curved Page with Cotton-Rag Paper Normal & Roughness Maps */}
      <mesh
        geometry={rightRestGeom}
        receiveShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          if (clampedSpread < totalSpreads - 1) {
            rightHoverTargetRef.current = 0.7;
            document.body.style.cursor = 'pointer';
            invalidate();
          }
        }}
        onPointerOut={() => {
          rightHoverTargetRef.current = 0;
          document.body.style.cursor = 'default';
          invalidate();
        }}
        onPointerDown={(e) => handlePagePointerDown('right', e)}
      >
        <meshStandardMaterial
          map={rightTex}
          emissive="#FFFDF8"
          emissiveMap={rightTex}
          emissiveIntensity={0.28}
          normalMap={paperPBR.normalMap}
          normalScale={paperPBR.normalScale}
          roughnessMap={paperPBR.roughnessMap}
          color="#FFFFFF"
          roughness={0.98}
          metalness={0}
          envMapIntensity={0.08}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Woven Silk Grosgrain Bookmark Ribbon Placed Dynamically at the Last Written Page */}
      <group ref={ribbonGroupRef}>
        <mesh
          geometry={openRibbonGeom}
          castShadow
          receiveShadow
          renderOrder={4}
        >
          <meshPhysicalMaterial
            color={ribbonColor}
            map={ribbonPBR.albedoDetailMap}
            normalMap={ribbonPBR.normalMap}
            normalScale={ribbonPBR.normalScale}
            roughnessMap={ribbonPBR.roughnessMap}
            roughness={0.48}
            metalness={0.04}
            sheen={0.78}
            sheenRoughness={0.42}
            sheenColor="#F6E9D7"
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Dynamic Moving Cast Shadow Gliding Cleanly Above the Resting Arch Beneath the Turning Leaf */}
      <mesh
        ref={turnShadowRef}
        visible={false}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, Math.max(leftSurfaceY, rightSurfaceY) + 0.096, 0]}
        renderOrder={6}
      >
        <planeGeometry args={[PAGE_W * 0.96, PAGE_H * 0.94]} />
        <meshBasicMaterial
          ref={turnShadowMatRef}
          map={turnShadowTex}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* Active Curved Turning Page Leaf */}
      <group ref={turningGroupRef} visible={false}>
        <mesh geometry={turnFrontGeom} castShadow receiveShadow renderOrder={7}>
          <meshStandardMaterial
            map={turnFrontTex}
            emissive="#FFFDF8"
            emissiveMap={turnFrontTex}
            emissiveIntensity={0.28}
            normalMap={paperPBR.normalMap}
            normalScale={paperPBR.normalScale}
            roughnessMap={paperPBR.roughnessMap}
            color="#FFFFFF"
            roughness={0.97}
            metalness={0}
            envMapIntensity={0.08}
            side={THREE.FrontSide}
          />
        </mesh>
        <mesh geometry={turnBackGeom} castShadow receiveShadow renderOrder={7}>
          <meshStandardMaterial
            map={turnBackTex}
            emissive="#FFFDF8"
            emissiveMap={turnBackTex}
            emissiveIntensity={0.28}
            normalMap={paperPBR.normalMap}
            normalScale={paperPBR.normalScale}
            roughnessMap={paperPBR.roughnessMap}
            color="#FFFFFF"
            roughness={0.97}
            metalness={0}
            envMapIntensity={0.08}
            side={THREE.BackSide}
          />
        </mesh>
      </group>
    </group>
  );
});

export interface ClosedWallBook3DProps {
  book: DiaryBook;
  position: [number, number, number];
  rotationY: number;
  selected: boolean;
  onSelect: (book: DiaryBook) => void;
  onHover?: (book: DiaryBook | null) => void;
}

const BOOK_W = 1.24;
const BOOK_H = 1.66;
const BOOK_THICK = 0.22;

interface SharedClosedBookGeoms {
  board: THREE.BufferGeometry;
  pageBlock: THREE.BufferGeometry;
  headband: THREE.BufferGeometry;
  spine: THREE.BufferGeometry;
  cord: THREE.BufferGeometry;
  ribbonEarly: THREE.BufferGeometry;
  ribbonMid: THREE.BufferGeometry;
  ribbonLate: THREE.BufferGeometry;
  ribbonShadowPlane: THREE.BufferGeometry;
  shadowPlane: THREE.BufferGeometry;
}

let sharedClosedBookGeoms: SharedClosedBookGeoms | null = null;

function buildClosedBookRibbonDrape(exitY: number, curveBias: number): THREE.BufferGeometry {
  const halfH = BOOK_H / 2;
  const pts: THREE.Vector3[] = [
    // Tucked naturally between the stacked pages inside the closed book
    new THREE.Vector3(0.14, exitY, halfH - 0.14),
    // Emerges cleanly from the white page edges at the author's last written depth
    new THREE.Vector3(0.17, exitY, halfH - 0.02),
    // Soft fabric bend rolling gently over the bottom hardcover lip
    new THREE.Vector3(0.195 + curveBias * 0.015, exitY * 0.54, halfH + 0.06),
    // Drops gracefully down onto the hardwood desk
    new THREE.Vector3(0.22 + curveBias * 0.028, 0.014, halfH + 0.155),
    // Natural relaxed S-curve tail resting flush on the wood planks with crisp swallowtail V-notch
    new THREE.Vector3(0.202 + curveBias * 0.02, 0.01, halfH + 0.29),
    new THREE.Vector3(0.242 + curveBias * 0.038, 0.009, halfH + 0.425),
  ];

  return createDrapedRibbonGeometry({
    points: pts,
    width: 0.072,
    lengthSegments: 28,
    widthSegments: 6,
    notchDepth: 0.098,
    camber: 0.0042,
    endTwist: 0.06 * (curveBias >= 0 ? 1 : -1),
  });
}

/**
 * Module-level pooled geometries shared across every closed book on the Confession Wall.
 * Eliminates repeated geometry allocation & GC churn when paginating through 50+ books.
 */
function getSharedClosedBookGeoms(): SharedClosedBookGeoms {
  if (sharedClosedBookGeoms) return sharedClosedBookGeoms;
  sharedClosedBookGeoms = {
    board: createBeveledBoardGeometry(BOOK_W, BOOK_H, 0.038, 0.042),
    pageBlock: new THREE.BoxGeometry(BOOK_W - 0.09, BOOK_THICK - 0.06, BOOK_H - 0.09),
    headband: new THREE.BoxGeometry(0.06, BOOK_THICK - 0.065, 0.022),
    spine: new THREE.CylinderGeometry(
      BOOK_THICK * 0.5,
      BOOK_THICK * 0.5,
      BOOK_H - 0.02,
      14,
      1,
      false,
      0,
      Math.PI
    ),
    cord: new THREE.CylinderGeometry(
      BOOK_THICK * 0.525,
      BOOK_THICK * 0.525,
      0.032,
      10,
      1,
      false,
      0,
      Math.PI
    ),
    // Three pooled draped swallowtail silk ribbon depths matching early / mid / late last-written page
    ribbonEarly: buildClosedBookRibbonDrape(0.145, -0.5),
    ribbonMid: buildClosedBookRibbonDrape(0.11, 0.4),
    ribbonLate: buildClosedBookRibbonDrape(0.076, 1.0),
    ribbonShadowPlane: new THREE.PlaneGeometry(0.14, 0.42),
    shadowPlane: new THREE.PlaneGeometry(BOOK_W * 1.46, BOOK_H * 1.38),
  };
  return sharedClosedBookGeoms;
}

/**
 * Handcrafted multi-part closed hardcover diary resting on the Confession Wall desk.
 * Uses pooled geometries, woven silk swallowtail bookmark emerging at the written page depth,
 * and calibrated shaders so 6 books per shelf render at a locked 60 FPS in Chrome.
 */
export const ClosedWallBook3D: React.FC<ClosedWallBook3DProps> = React.memo(({
  book,
  position,
  rotationY,
  selected,
  onSelect,
  onHover,
}) => {
  const { gl, invalidate } = useThree();
  const maxAnisotropy = useMemo(() => gl.capabilities.getMaxAnisotropy(), [gl]);
  const groupRef = useRef<THREE.Group>(null);
  const hoveredRef = useRef(false);

  const geoms = useMemo(() => getSharedClosedBookGeoms(), []);
  const coverPBR = useMemo(() => getCoverMaterialMaps(book.coverMaterial), [book.coverMaterial]);
  const ribbonPBR = useMemo(() => getRibbonMaterialMaps(maxAnisotropy), [maxAnisotropy]);
  const coverTex = useMemo(
    () => getOrBuildCoverTexture(book, maxAnisotropy),
    [book, maxAnisotropy]
  );
  const pageEdgeTex = useMemo(() => getPageEdgeTexture(), []);
  const headbandTex = useMemo(() => getHeadbandTexture(), []);
  const contactShadowTex = useMemo(() => getContactShadowTexture(), []);

  // Pick ribbon exit depth inside the page block matching the author's last written page
  const bookmarkLoc = useMemo(() => findLastWrittenBookmarkPosition(book), [book]);
  const ribbonGeom =
    bookmarkLoc.depthRatio < 0.45
      ? geoms.ribbonEarly
      : bookmarkLoc.depthRatio < 0.72
      ? geoms.ribbonMid
      : geoms.ribbonLate;
  const ribbonColor = useMemo(() => resolveSilkRibbonColor(book.coverColor), [book.coverColor]);

  useFrame((_, rawDelta) => {
    const grp = groupRef.current;
    if (!grp) return;
    const isActive = hoveredRef.current || selected;
    const targetY = position[1] + (isActive ? 0.14 : 0);
    const targetRotX = isActive ? -0.095 : 0;

    if (
      Math.abs(grp.position.y - targetY) < 0.0005 &&
      Math.abs(grp.rotation.x - targetRotX) < 0.0005 &&
      Math.abs(grp.scale.x - 1) < 0.0005
    ) {
      return;
    }

    const dt = Math.min(0.08, rawDelta);
    easing.damp(grp.position, 'y', targetY, 0.14, dt);
    easing.damp(grp.rotation, 'x', targetRotX, 0.14, dt);
    easing.damp(grp.scale, 'x', 1, 0.16, dt);
    easing.damp(grp.scale, 'y', 1, 0.16, dt);
    easing.damp(grp.scale, 'z', 1, 0.16, dt);
  });

  return (
    <group position={[position[0], 0, position[2]]} rotation={[0, rotationY, 0]}>
      {/* Grounded contact shadow beneath hardcover */}
      <mesh
        geometry={geoms.shadowPlane}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[-0.03, 0.008, 0.05]}
        renderOrder={2}
      >
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={0.84}
          depthWrite={false}
        />
      </mesh>

      {/* Soft grounded shadow directly beneath the draped silk bookmark tail */}
      <mesh
        geometry={geoms.ribbonShadowPlane}
        rotation={[-Math.PI / 2, 0, -0.14]}
        position={[0.21, 0.006, BOOK_H / 2 + 0.18]}
        renderOrder={2}
      >
        <meshBasicMaterial
          map={contactShadowTex}
          transparent
          opacity={0.48}
          depthWrite={false}
        />
      </mesh>

      <group
        ref={groupRef}
        position={[0, position[1] - 0.04, 0]}
        scale={[0.96, 0.96, 0.96]}
        onPointerOver={(e) => {
          e.stopPropagation();
          hoveredRef.current = true;
          document.body.style.cursor = 'pointer';
          onHover?.(book);
          invalidate();
        }}
        onPointerOut={() => {
          hoveredRef.current = false;
          document.body.style.cursor = 'default';
          onHover?.(null);
          invalidate();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(book);
        }}
      >
        {/* Bottom Beveled Cover Board */}
        <mesh geometry={geoms.board} position={[0, 0.02, 0]} receiveShadow>
          <meshStandardMaterial
            color={book.coverColor}
            map={coverPBR.albedoDetailMap}
            roughness={coverPBR.roughness}
            metalness={coverPBR.metalness}
          />
        </mesh>

        {/* Layered Paper Page Block */}
        <mesh geometry={geoms.pageBlock} position={[0.02, BOOK_THICK * 0.5, 0]} receiveShadow>
          <meshStandardMaterial map={pageEdgeTex} color="#FAF5EB" roughness={0.92} />
        </mesh>

        {/* Woven Cloth Headband & Tailband peeking at spine ends */}
        <mesh
          geometry={geoms.headband}
          position={[-BOOK_W / 2 + 0.055, BOOK_THICK * 0.5, -BOOK_H / 2 + 0.042]}
        >
          <meshStandardMaterial map={headbandTex} roughness={0.85} />
        </mesh>
        <mesh
          geometry={geoms.headband}
          position={[-BOOK_W / 2 + 0.055, BOOK_THICK * 0.5, BOOK_H / 2 - 0.042]}
        >
          <meshStandardMaterial map={headbandTex} roughness={0.85} />
        </mesh>

        {/* Rounded Spine Cylinder */}
        <mesh
          geometry={geoms.spine}
          position={[-BOOK_W / 2 + 0.02, BOOK_THICK * 0.5, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          receiveShadow
        >
          <meshStandardMaterial
            color={book.coverColor}
            map={coverPBR.albedoDetailMap}
            normalMap={coverPBR.normalMap}
            normalScale={coverPBR.normalScale}
            roughness={coverPBR.roughness}
            metalness={coverPBR.metalness}
          />
        </mesh>

        {/* Raised Binding Cords on Spine */}
        {[-0.48, 0, 0.48].map((zOff) => (
          <mesh
            key={zOff}
            geometry={geoms.cord}
            position={[-BOOK_W / 2 - 0.004, BOOK_THICK * 0.5, zOff]}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <meshStandardMaterial
              color={book.coverColor}
              roughness={coverPBR.roughness}
              metalness={coverPBR.metalness}
            />
          </mesh>
        ))}

        {/* Hero Top Foil-Debossed Beveled Front Cover */}
        <mesh geometry={geoms.board} position={[0, BOOK_THICK - 0.019, 0]} castShadow receiveShadow>
          <meshPhysicalMaterial
            map={coverTex}
            color="#FFFFFF"
            normalMap={coverPBR.normalMap}
            normalScale={coverPBR.normalScale}
            roughnessMap={coverPBR.roughnessMap}
            roughness={coverPBR.roughness}
            metalness={coverPBR.metalness}
            clearcoat={coverPBR.clearcoat}
            clearcoatRoughness={coverPBR.clearcoatRoughness}
            sheen={coverPBR.sheen}
            sheenRoughness={coverPBR.sheenRoughness}
            envMapIntensity={book.coverMaterial === 'leather' ? 0.56 : 0.34}
          />
        </mesh>

        {/* Draped Woven Grosgrain Silk Bookmark Emerging From the Author's Written Page Depth */}
        <mesh geometry={ribbonGeom} renderOrder={4}>
          <meshStandardMaterial
            color={ribbonColor}
            map={ribbonPBR.albedoDetailMap}
            normalMap={ribbonPBR.normalMap}
            normalScale={ribbonPBR.normalScale}
            roughnessMap={ribbonPBR.roughnessMap}
            roughness={0.52}
            metalness={0.04}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    </group>
  );
});


