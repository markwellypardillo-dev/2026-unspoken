import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { easing } from 'maath';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AppMode, DiaryBook, MobilePageFocus } from '../types/diary';
import { WALL_BOOKS_PER_PAGE, computeWallBookLayout } from '../utils/pagePhysics';
import {
  computeOptimalDprBounds,
  computeShadowMapSize,
  resolveCanvasFrameloop,
} from '../utils/renderBudget';
import { DeskProps3D } from './DeskProps3D';
import { getDappledCanopyTexture, getDeskTextures } from './proceduralTextures';
import { ClosedWallBook3D, OpenBook3D } from './TactileBook3D';
import { detectSoftwareWebGL, isWebGLAvailable } from './webglCapabilities';

interface StudioScene3DProps {
  mode: AppMode;
  isDark: boolean;
  isPortrait: boolean;
  mobilePageFocus: MobilePageFocus;
  wallBooks: DiaryBook[];
  wallPageIndex: number;
  activeBook: DiaryBook;
  spreadIndex: number;
  flipSignal: { id: number; direction: 'next' | 'prev' } | null;
  pauseRendering?: boolean;
  onFlipComplete: (nextSpreadIndex: number) => void;
  onRequestFlip: (direction: 'next' | 'prev') => void;
  onSwipeHorizontal?: (direction: 'left' | 'right') => void;
  onSelectWallBook: (book: DiaryBook) => void;
  onHoverWallBook: (book: DiaryBook | null) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, 0.12, 0.1);
const _deskNormalScaleLight = new THREE.Vector2(0.46, 0.46);
const _deskNormalScaleDark = new THREE.Vector2(0.56, 0.56);

class CanvasErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const StudioRig: React.FC<{
  mode: AppMode;
  isDark: boolean;
  isPortrait: boolean;
  mobilePageFocus: MobilePageFocus;
  wallPageIndex: number;
  isSoftwareGl: boolean;
  animActiveRef: React.MutableRefObject<boolean>;
}> = ({ mode, isDark, isPortrait, mobilePageFocus, wallPageIndex, isSoftwareGl, animActiveRef }) => {
  const { gl, scene, camera, invalidate } = useThree();
  const canopyRef = useRef<THREE.Mesh>(null);
  const pointerOffset = useRef({ x: 0, y: 0 });
  const elapsedRef = useRef(0);
  const cameraMovingRef = useRef(true);

  const deskTextures = useMemo(
    () => getDeskTextures(isDark ? 'dark' : 'light', gl.capabilities.getMaxAnisotropy()),
    [gl, isDark]
  );
  const canopyTex = useMemo(() => getDappledCanopyTexture(), []);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();
    invalidate();
    return () => {
      envTarget.dispose();
    };
  }, [gl, scene, invalidate]);

  // Sunlit Warm Honeyed Oak horizon (Light) vs. Deep Smoked Walnut Midnight horizon (Dark)
  const bgHex = isDark ? '#120D0A' : '#DFCFB9';
  const deskTint = isDark ? '#EDE2D6' : '#FFFDF8';

  useEffect(() => {
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDark ? 0.072 : 0.042);
    invalidate();
  }, [scene, bgHex, isDark, invalidate]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointerOffset.current.x = nx;
      pointerOffset.current.y = ny;
      if (isSoftwareGl) invalidate();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [isSoftwareGl, invalidate]);

  // Software-WebGL fenceSync frame pacing so headless browsers & weak devices never stall
  useEffect(() => {
    if (!isSoftwareGl) return;
    let cancelled = false;
    let timerId = 0;

    const scheduleNext = () => {
      if (cancelled) return;
      const rawGl = gl.getContext() as WebGL2RenderingContext;
      const sync =
        typeof rawGl.fenceSync === 'function'
          ? rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0)
          : null;
      if (sync) rawGl.flush();

      const poll = () => {
        if (cancelled) {
          if (sync) rawGl.deleteSync(sync);
          return;
        }
        const status = sync ? rawGl.getSyncParameter(sync, rawGl.SYNC_STATUS) : rawGl.SIGNALED;
        if (status === rawGl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 10);
        } else {
          if (sync) rawGl.deleteSync(sync);
          timerId = window.setTimeout(() => {
            if (!cancelled && (animActiveRef.current || cameraMovingRef.current)) {
              invalidate();
            }
            scheduleNext();
          }, 90);
        }
      };
      timerId = window.setTimeout(poll, 10);
    };

    invalidate();
    scheduleNext();
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [gl, isSoftwareGl, animActiveRef, invalidate]);

  // Trigger camera damping & fresh render whenever mode, orientation, page focus, or wall shelf page changes
  useEffect(() => {
    cameraMovingRef.current = true;
    invalidate();
  }, [mode, isPortrait, mobilePageFocus, wallPageIndex, invalidate]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(0.08, rawDelta);
    elapsedRef.current += dt;
    const t = elapsedRef.current;

    // Gentle swaying dappled tree-leaf sunlight
    if (canopyRef.current) {
      canopyRef.current.position.x = Math.sin(t * 0.36) * 0.34 + Math.cos(t * 0.2) * 0.14;
      canopyRef.current.position.z = Math.cos(t * 0.3) * 0.22;
      canopyRef.current.rotation.z = Math.sin(t * 0.25) * 0.042;
    }

    const px = isPortrait ? 0 : pointerOffset.current.x * 0.11;
    const py = isPortrait ? 0 : pointerOffset.current.y * 0.06;

    if (mode === 'wall') {
      if (isPortrait) {
        // Portrait phone Wall view: calibrated for narrow horizontal FOV (aspect ~0.46)
        _camTargetPos.set(0, 8.35, 4.45);
        _camLookAt.set(0, 0.05, 0.22);
      } else {
        // Desktop Wall view
        _camTargetPos.set(px * 1.2, 4.75 - py * 0.35, 4.65);
        _camLookAt.set(0, 0.06, 0.42);
      }
    } else if (isPortrait) {
      // Mobile Portrait Reading / My Diary view: closer overhead angle fills ~96% of phone width with minimal oblique blur
      if (mobilePageFocus === 'left') {
        _camTargetPos.set(-0.81, 4.74, 0.88);
        _camLookAt.set(-0.81, 0.1, 0.06);
      } else if (mobilePageFocus === 'right') {
        _camTargetPos.set(0.81, 4.74, 0.88);
        _camLookAt.set(0.81, 0.1, 0.06);
      } else {
        // Full open spread view on portrait phone
        _camTargetPos.set(0, 9.8, 2.9);
        _camLookAt.set(0, 0.1, 0.12);
      }
    } else {
      // Desktop Reading / My Diary view: closer, crisp editorial framing
      _camTargetPos.set(px * 0.45, 3.24 - py * 0.22, 1.88);
      _camLookAt.set(0, 0.1, 0.13);
    }

    const smoothTime = isSoftwareGl ? 0.08 : 0.22;
    easing.damp3(camera.position, _camTargetPos, smoothTime, dt);
    easing.damp3(_currentLookAt, _camLookAt, smoothTime, dt);
    camera.lookAt(_currentLookAt);

    if (isSoftwareGl) {
      const dist = camera.position.distanceTo(_camTargetPos);
      if (dist < 0.04) {
        camera.position.copy(_camTargetPos);
        _currentLookAt.copy(_camLookAt);
        camera.lookAt(_currentLookAt);
        cameraMovingRef.current = false;
      } else {
        cameraMovingRef.current = true;
      }
    }
  });

  return (
    <>
      {/* Primary Key Light: Golden Afternoon Sun (Light) vs. Warm Study Lamp (Dark) */}
      <directionalLight
        position={isDark ? [-3.4, 6.2, 2.6] : [4.4, 6.9, 3.1]}
        intensity={isDark ? 1.48 : 1.82}
        color={isDark ? '#FFD59E' : '#FFECC8'}
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={computeShadowMapSize(isPortrait, isSoftwareGl)}
        shadow-mapSize-height={computeShadowMapSize(isPortrait, isSoftwareGl)}
        shadow-camera-near={1}
        shadow-camera-far={20}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={5.5}
        shadow-camera-bottom={-5.5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Warm/Cool Contrast Hemisphere Fill: Sky Blue & Oak Bounce (Light) vs. Moonlight & Walnut (Dark) */}
      <hemisphereLight
        args={[
          isDark ? '#7E96BA' : '#D5E5F6',
          isDark ? '#2B1F16' : '#BA9B77',
          isDark ? 0.56 : 0.78,
        ]}
      />

      {/* Focused Overhead Reading-Lamp Pool in Dark Mode so central books glow warmly */}
      {isDark && (
        <pointLight
          position={[0.2, 4.4, 0.3]}
          color="#FFC88A"
          intensity={3.6}
          distance={12}
          decay={1.65}
        />
      )}

      {/* Sculpting Rim Light to catch Leather Pebbles, Linen Weave, Brass Nib & Page Edges */}
      <directionalLight
        position={isDark ? [4.6, 3.2, -3.5] : [-4.5, 3.2, -3.4]}
        intensity={isDark ? 0.78 : 0.56}
        color={isDark ? '#98B2D6' : '#F8DFBA'}
      />

      {/* Architectural Hardwood Plank Desk Surface (Sunlit White Oak / Smoked Walnut) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[34, 34]} />
        <meshStandardMaterial
          map={deskTextures.map}
          normalMap={deskTextures.normalMap}
          normalScale={isDark ? _deskNormalScaleDark : _deskNormalScaleLight}
          roughnessMap={deskTextures.roughnessMap}
          color={deskTint}
          roughness={isDark ? 0.78 : 0.84}
          metalness={0.03}
          envMapIntensity={isDark ? 0.62 : 0.42}
        />
      </mesh>

      {/* Artisanal Desk Companions (Brass Fountain Pen, Ceramic Cup, Candle) & Light Pools */}
      <DeskProps3D mode={mode} isDark={isDark} isPortrait={isPortrait} />

      {/* Slowly Swaying Dappled Tree-Leaf Sunlight Shadow Plane */}
      <mesh
        ref={canopyRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 1.38, 0]}
        renderOrder={10}
      >
        <planeGeometry args={[11.2, 9.2]} />
        <meshBasicMaterial
          map={canopyTex}
          transparent
          opacity={isDark ? 0.05 : mode === 'wall' ? 0.24 : 0.1}
          depthWrite={false}
          polygonOffset
          polygonOffsetFactor={-1}
        />
      </mesh>
    </>
  );
};

export const StudioScene3D: React.FC<StudioScene3DProps> = ({
  mode,
  isDark,
  isPortrait,
  mobilePageFocus,
  wallBooks,
  wallPageIndex,
  activeBook,
  spreadIndex,
  flipSignal,
  pauseRendering = false,
  onFlipComplete,
  onRequestFlip,
  onSwipeHorizontal,
  onSelectWallBook,
  onHoverWallBook,
}) => {
  const [contextLost, setContextLost] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );
  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareWebGL(), []);
  const dprBounds = useMemo(
    () =>
      computeOptimalDprBounds(
        typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        isPortrait,
        isSoftwareGl
      ),
    [isPortrait, isSoftwareGl]
  );
  const [adaptiveDpr, setAdaptiveDpr] = useState(dprBounds.initial);
  const animActiveRef = useRef(false);

  useEffect(() => {
    setAdaptiveDpr(dprBounds.initial);
  }, [dprBounds.initial]);

  useEffect(() => {
    const onVisibility = () => {
      setIsTabHidden(document.visibilityState === 'hidden');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const canvasFrameloop = resolveCanvasFrameloop({
    isSoftwareGl,
    isPausedByModal: pauseRendering,
    isTabHidden,
  });

  // Mobile touch swipe tracker for effortless thumb page turning
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Strict hard cap: at most 6 3D books are ever mounted on the desk at once
  const visibleWallBooks = useMemo(
    () => wallBooks.slice(0, WALL_BOOKS_PER_PAGE),
    [wallBooks]
  );
  const wallPositions = useMemo(
    () => computeWallBookLayout(visibleWallBooks.length, isPortrait),
    [visibleWallBooks.length, isPortrait]
  );

  const fallbackUi = (
    <div
      data-testid="scene-fallback"
      className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
    >
      <p className="font-editorial text-2xl mb-2">2026 Unspoken</p>
      <p className="text-sm text-[var(--ink-muted)] max-w-md">
        Interactive 3D view is temporarily paused. You can still browse confessions and edit your
        diary spreads using the controls below.
      </p>
    </div>
  );

  if (!webglSupported || contextLost) {
    return fallbackUi;
  }

  return (
    <div
      data-testid="scene-canvas-container"
      data-mode={mode}
      data-spread={spreadIndex}
      data-portrait={isPortrait ? 'true' : 'false'}
      data-page-focus={mobilePageFocus}
      className="w-full h-full relative touch-none"
      onTouchStart={(e) => {
        if (mode === 'wall' || e.touches.length !== 1) return;
        touchStartRef.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
        };
      }}
      onTouchEnd={(e) => {
        if (!touchStartRef.current || mode === 'wall') return;
        const touch = e.changedTouches[0];
        if (!touch) return;
        const dx = touch.clientX - touchStartRef.current.x;
        const dy = touch.clientY - touchStartRef.current.y;
        touchStartRef.current = null;

        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          onSwipeHorizontal?.(dx < 0 ? 'left' : 'right');
        }
      }}
    >
      <CanvasErrorBoundary fallback={fallbackUi}>
        <Canvas
          frameloop={canvasFrameloop}
          dpr={adaptiveDpr}
          shadows={!isSoftwareGl}
          camera={{ position: isPortrait ? [0, 6.95, 5.25] : [0, 4.75, 4.65], fov: isPortrait ? 42 : 36, near: 0.1, far: 45 }}
          gl={{
            antialias: !isSoftwareGl || isPortrait,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.02,
            outputColorSpace: THREE.SRGBColorSpace,
          }}
          onCreated={({ gl }) => {
            const dom = gl.domElement;
            dom.addEventListener('webglcontextlost', (ev) => {
              ev.preventDefault();
              setContextLost(true);
            });
            dom.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          {!isSoftwareGl && !pauseRendering && !isTabHidden && (
            <PerformanceMonitor
              ms={450}
              iterations={6}
              bounds={() => [42, 57]}
              onDecline={() =>
                setAdaptiveDpr((prev) =>
                  Math.max(dprBounds.min, Number((prev - 0.18).toFixed(2)))
                )
              }
              onIncline={() =>
                setAdaptiveDpr((prev) =>
                  Math.min(dprBounds.max, Number((prev + 0.12).toFixed(2)))
                )
              }
              onFallback={() => setAdaptiveDpr(dprBounds.min)}
            />
          )}

          <StudioRig
            mode={mode}
            isDark={isDark}
            isPortrait={isPortrait}
            mobilePageFocus={mobilePageFocus}
            wallPageIndex={wallPageIndex}
            isSoftwareGl={isSoftwareGl}
            animActiveRef={animActiveRef}
          />

          {mode === 'wall' ? (
            <group position={[0, 0, 0]}>
              {visibleWallBooks.map((book, idx) => {
                const slot = wallPositions[idx];
                if (!slot) return null;
                return (
                  <ClosedWallBook3D
                    key={book.id}
                    book={book}
                    position={slot.pos}
                    rotationY={slot.rotY}
                    selected={false}
                    onSelect={onSelectWallBook}
                    onHover={onHoverWallBook}
                  />
                );
              })}
            </group>
          ) : (
            <OpenBook3D
              book={activeBook}
              spreadIndex={spreadIndex}
              flipSignal={flipSignal}
              onFlipComplete={onFlipComplete}
              onRequestFlip={onRequestFlip}
              onAnimationActive={(active) => {
                animActiveRef.current = active;
              }}
            />
          )}
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
};

export default StudioScene3D;
