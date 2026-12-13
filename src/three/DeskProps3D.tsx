import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AppMode } from '../types/diary';

interface DeskProps3DProps {
  mode: AppMode;
  isDark: boolean;
  isPortrait: boolean;
}

let warmGlowTexCache: THREE.CanvasTexture | null = null;
let sunbeamTexCache: THREE.CanvasTexture | null = null;
let ceramicSpeckleCache: THREE.CanvasTexture | null = null;
let softRoundShadowCache: THREE.CanvasTexture | null = null;
let softPenShadowCache: THREE.CanvasTexture | null = null;

function getSoftRoundShadowTexture(): THREE.CanvasTexture {
  if (softRoundShadowCache) return softRoundShadowCache;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(18, 11, 6, 0.56)');
  grad.addColorStop(0.55, 'rgba(18, 11, 6, 0.24)');
  grad.addColorStop(1, 'rgba(18, 11, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  softRoundShadowCache = tex;
  return tex;
}

function getSoftPenShadowTexture(): THREE.CanvasTexture {
  if (softPenShadowCache) return softPenShadowCache;
  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.filter = 'blur(8px)';
  ctx.fillStyle = 'rgba(18, 11, 6, 0.52)';
  ctx.beginPath();
  ctx.ellipse(w / 2, h / 2, w * 0.41, h * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  softPenShadowCache = tex;
  return tex;
}

function getWarmGlowTexture(): THREE.CanvasTexture {
  if (warmGlowTexCache) return warmGlowTexCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 198, 128, 0.34)');
  grad.addColorStop(0.45, 'rgba(235, 152, 78, 0.14)');
  grad.addColorStop(1, 'rgba(235, 152, 78, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  warmGlowTexCache = tex;
  return tex;
}

function getSunbeamTexture(): THREE.CanvasTexture {
  if (sunbeamTexCache) return sunbeamTexCache;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Diagonal warm afternoon window pane light shafts
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.42);
  const beamGrad = ctx.createLinearGradient(-size * 0.5, 0, size * 0.5, 0);
  beamGrad.addColorStop(0, 'rgba(255, 240, 206, 0)');
  beamGrad.addColorStop(0.22, 'rgba(255, 240, 206, 0.22)');
  beamGrad.addColorStop(0.46, 'rgba(255, 240, 206, 0.04)');
  beamGrad.addColorStop(0.62, 'rgba(255, 240, 206, 0.26)');
  beamGrad.addColorStop(0.84, 'rgba(255, 240, 206, 0.1)');
  beamGrad.addColorStop(1, 'rgba(255, 240, 206, 0)');
  ctx.fillStyle = beamGrad;
  ctx.fillRect(-size * 0.6, -size * 0.48, size * 1.2, size * 0.96);
  ctx.restore();

  // Soft radial fade at outer edges
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.49);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(0.75, 'rgba(255,255,255,0.6)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  sunbeamTexCache = tex;
  return tex;
}

function getCeramicSpeckleTexture(): THREE.CanvasTexture {
  if (ceramicSpeckleCache) return ceramicSpeckleCache;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#EAE2D6';
  ctx.fillRect(0, 0, size, size);

  // Subtle kiln-fired stoneware mineral speckles
  for (let i = 0; i < 420; i++) {
    const n1 = Math.sin(i * 127.1 + 3.1) * 43758.5453;
    const n2 = Math.sin(i * 269.5 + 7.3) * 43758.5453;
    const n3 = Math.sin(i * 419.2 + 11.7) * 43758.5453;
    const x = (n1 - Math.floor(n1)) * size;
    const y = (n2 - Math.floor(n2)) * size;
    const r = 0.6 + (n3 - Math.floor(n3)) * 1.6;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(92, 74, 58, 0.34)' : 'rgba(130, 108, 88, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  ceramicSpeckleCache = tex;
  return tex;
}

/**
 * Handcrafted Brushed-Brass & Lacquered Fountain Pen resting flat on the wooden desk.
 */
const BrassFountainPen3D: React.FC<{
  position: [number, number, number];
  rotationY: number;
  isDark: boolean;
}> = ({ position, rotationY, isDark }) => {
  const penShadowTex = useMemo(() => getSoftPenShadowTexture(), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Soft feathered linear contact shadow beneath pen */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.02, 0.005, 0.015]} renderOrder={2}>
        <planeGeometry args={[1.48, 0.34]} />
        <meshBasicMaterial map={penShadowTex} transparent opacity={0.82} depthWrite={false} />
      </mesh>

      <group position={[0, 0.048, 0]} rotation={[0, 0, Math.PI / 2]}>
        {/* Main lacquered barrel */}
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.044, 0.048, 0.78, 18]} />
          <meshPhysicalMaterial
            color={isDark ? '#2B221D' : '#1F2421'}
            roughness={0.22}
            metalness={0.12}
            clearcoat={0.7}
            clearcoatRoughness={0.18}
          />
        </mesh>

        {/* Tapered end finial */}
        <mesh position={[0, 0.49, 0]}>
          <cylinderGeometry args={[0.032, 0.044, 0.1, 14]} />
          <meshStandardMaterial color="#C8A25A" roughness={0.28} metalness={0.88} />
        </mesh>

        {/* Brushed brass center cap band */}
        <mesh position={[0, -0.22, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.065, 16]} />
          <meshStandardMaterial color="#D4B06A" roughness={0.24} metalness={0.92} />
        </mesh>

        {/* Tapered grip section */}
        <mesh position={[0, -0.36, 0]}>
          <cylinderGeometry args={[0.032, 0.046, 0.22, 14]} />
          <meshStandardMaterial color="#201C19" roughness={0.38} metalness={0.15} />
        </mesh>

        {/* Gold fountain nib */}
        <mesh position={[0, -0.54, 0]}>
          <coneGeometry args={[0.028, 0.16, 8]} />
          <meshStandardMaterial color="#DFBA6E" roughness={0.18} metalness={0.95} />
        </mesh>

        {/* Pocket clip */}
        <mesh position={[0.052, 0.18, 0]}>
          <boxGeometry args={[0.012, 0.48, 0.024]} />
          <meshStandardMaterial color="#D4B06A" roughness={0.25} metalness={0.9} />
        </mesh>
      </group>
    </group>
  );
};

/**
 * Hand-thrown ceramic stoneware tea cup & saucer resting outside the book area.
 */
const CeramicTeaCup3D: React.FC<{
  position: [number, number, number];
  isDark: boolean;
}> = ({ position, isDark }) => {
  const ceramicTex = useMemo(() => getCeramicSpeckleTexture(), []);
  const roundShadowTex = useMemo(() => getSoftRoundShadowTexture(), []);

  const saucerGeom = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0.01),
      new THREE.Vector2(0.28, 0.012),
      new THREE.Vector2(0.46, 0.045),
      new THREE.Vector2(0.51, 0.072),
      new THREE.Vector2(0.48, 0.084),
      new THREE.Vector2(0.26, 0.036),
      new THREE.Vector2(0, 0.032),
    ];
    const g = new THREE.LatheGeometry(pts, 28);
    g.computeVertexNormals();
    return g;
  }, []);

  const cupGeom = useMemo(() => {
    const pts = [
      new THREE.Vector2(0, 0.035),
      new THREE.Vector2(0.22, 0.038),
      new THREE.Vector2(0.29, 0.18),
      new THREE.Vector2(0.32, 0.42),
      new THREE.Vector2(0.305, 0.45),
      new THREE.Vector2(0.275, 0.44),
      new THREE.Vector2(0.245, 0.18),
      new THREE.Vector2(0.18, 0.068),
      new THREE.Vector2(0, 0.065),
    ];
    const g = new THREE.LatheGeometry(pts, 28);
    g.computeVertexNormals();
    return g;
  }, []);

  useEffect(() => {
    return () => {
      saucerGeom.dispose();
      cupGeom.dispose();
    };
  }, [saucerGeom, cupGeom]);

  return (
    <group position={position}>
      {/* Soft feathered saucer shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.02, 0.006, 0.03]} renderOrder={2}>
        <planeGeometry args={[1.38, 1.38]} />
        <meshBasicMaterial map={roundShadowTex} transparent opacity={0.85} depthWrite={false} />
      </mesh>

      {/* Fluted ceramic saucer */}
      <mesh geometry={saucerGeom} castShadow receiveShadow>
        <meshStandardMaterial
          map={ceramicTex}
          color={isDark ? '#C9BBAE' : '#F4ECE2'}
          roughness={0.44}
          metalness={0.02}
        />
      </mesh>

      {/* Stoneware teacup */}
      <mesh geometry={cupGeom} castShadow receiveShadow>
        <meshStandardMaterial
          map={ceramicTex}
          color={isDark ? '#CFC1B4' : '#F6EFE6'}
          roughness={0.4}
          metalness={0.02}
        />
      </mesh>

      {/* Cup handle */}
      <mesh position={[0.31, 0.25, 0]} rotation={[0, 0, -Math.PI / 2]}>
        <torusGeometry args={[0.11, 0.026, 10, 18, Math.PI * 1.15]} />
        <meshStandardMaterial
          color={isDark ? '#C4B5A7' : '#EFE6DA'}
          roughness={0.52}
        />
      </mesh>

      {/* Warm steeped amber tea / espresso surface */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.37, 0]}>
        <circleGeometry args={[0.275, 24]} />
        <meshPhysicalMaterial
          color="#2B160B"
          roughness={0.08}
          metalness={0.05}
          clearcoat={0.95}
          clearcoatRoughness={0.06}
        />
      </mesh>
    </group>
  );
};

/**
 * Hand-poured Amber Glass Votive Candle — unlit decorative amber tumbler by day,
 * softly flickering warm golden study light in Evening / Dark mode.
 */
const AmberStudyCandle3D: React.FC<{
  position: [number, number, number];
  isDark: boolean;
}> = ({ position, isDark }) => {
  const flameRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const glowTex = useMemo(() => getWarmGlowTexture(), []);
  const roundShadowTex = useMemo(() => getSoftRoundShadowTexture(), []);

  useFrame(({ clock }) => {
    if (!isDark) return;
    const t = clock.elapsedTime;
    const flicker = 1 + Math.sin(t * 7.2) * 0.06 + Math.cos(t * 11.7) * 0.04;
    if (flameRef.current) {
      flameRef.current.scale.set(1, 0.94 + Math.sin(t * 9.5) * 0.08, 1);
    }
    if (lightRef.current) {
      lightRef.current.intensity = 2.6 * flicker;
    }
  });

  return (
    <group position={position}>
      {/* Soft feathered candle contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.02, 0.006, 0.03]} renderOrder={2}>
        <planeGeometry args={[0.98, 0.98]} />
        <meshBasicMaterial map={roundShadowTex} transparent opacity={0.85} depthWrite={false} />
      </mesh>

      {/* Subtle brass coaster base */}
      <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.33, 0.34, 0.03, 28]} />
        <meshStandardMaterial color="#B58E52" roughness={0.34} metalness={0.86} />
      </mesh>

      {/* Cream beeswax body inside tumbler */}
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.24, 0.23, 0.38, 22]} />
        <meshStandardMaterial
          color="#F3E5CA"
          roughness={0.78}
          emissive={isDark ? '#FFB25E' : '#000000'}
          emissiveIntensity={isDark ? 0.42 : 0}
        />
      </mesh>

      {/* Smoked amber glass vessel */}
      <mesh position={[0, 0.27, 0]}>
        <cylinderGeometry args={[0.275, 0.26, 0.49, 24, 1, true]} />
        <meshPhysicalMaterial
          color={isDark ? '#9E5A28' : '#8C5832'}
          roughness={0.14}
          metalness={0.05}
          transparent
          opacity={0.56}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Wick */}
      <mesh position={[0, 0.43, 0]}>
        <cylinderGeometry args={[0.007, 0.007, 0.05, 8]} />
        <meshStandardMaterial color="#1C1814" roughness={0.95} />
      </mesh>

      {/* Lit warm flame + golden point light & table glow halo in Dark mode */}
      {isDark && (
        <>
          <mesh ref={flameRef} position={[0, 0.49, 0]}>
            <coneGeometry args={[0.032, 0.11, 10]} />
            <meshBasicMaterial color="#FFD584" />
          </mesh>
          <pointLight
            ref={lightRef}
            position={[0, 0.72, 0]}
            color="#FFAE58"
            intensity={2.6}
            distance={9.5}
            decay={1.85}
          />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={2}>
            <planeGeometry args={[3.4, 3.4]} />
            <meshBasicMaterial
              map={glowTex}
              transparent
              opacity={0.78}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        </>
      )}
    </group>
  );
};

/**
 * Atmospheric Studio Props & Lighting Pools resting cleanly on the hardwood desk.
 * Positioned outside the book footprints so they frame desktop/wide views beautifully
 * without ever overlapping books or obstructing mobile reading.
 */
export const DeskProps3D: React.FC<DeskProps3DProps> = React.memo(({ mode, isDark, isPortrait }) => {
  const sunbeamTex = useMemo(() => getSunbeamTexture(), []);
  const warmGlowTex = useMemo(() => getWarmGlowTexture(), []);

  // Keep open reading mode ultra-focused on mobile; show full artisanal desk staging on desktop & wall
  const showDesktopSideProps = !isPortrait;

  return (
    <group>
      {/* Subtle Golden Afternoon Window Sunbeams in Light Mode (Wall & Reading) */}
      {!isDark && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0.4, 0.01, -0.2]}
          renderOrder={1}
        >
          <planeGeometry args={[12.5, 9.5]} />
          <meshBasicMaterial
            map={sunbeamTex}
            transparent
            opacity={mode === 'wall' ? 0.56 : 0.38}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Subtle Warm Desk-Lamp Pool across the Walnut Centerpiece in Dark Mode */}
      {isDark && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.01, 0.15]}
          renderOrder={1}
        >
          <planeGeometry args={[9.2, 7.6]} />
          <meshBasicMaterial
            map={warmGlowTex}
            transparent
            opacity={mode === 'wall' ? 0.58 : 0.44}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Artisanal Desk Companions — framed cleanly on the outer study margins on desktop */}
      {showDesktopSideProps && mode === 'wall' && (
        <>
          <AmberStudyCandle3D position={[-3.32, 0, -1.18]} isDark={isDark} />
          <CeramicTeaCup3D position={[3.32, 0, -1.08]} isDark={isDark} />
          <BrassFountainPen3D position={[2.86, 0, 1.18]} rotationY={1.18} isDark={isDark} />
        </>
      )}

      {showDesktopSideProps && mode !== 'wall' && (
        <>
          <AmberStudyCandle3D position={[-2.58, 0, -0.95]} isDark={isDark} />
          <BrassFountainPen3D position={[2.46, 0, 0.35]} rotationY={1.36} isDark={isDark} />
        </>
      )}
    </group>
  );
});
