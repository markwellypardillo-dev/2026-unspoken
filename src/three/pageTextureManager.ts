import * as THREE from 'three';
import { PROCEDURAL_POLAROID_PREFIX } from '../data/seedDiaries';
import type { DiaryBook, DiaryPage, PolaroidPhoto } from '../types/diary';

interface CacheEntry {
  texture: THREE.CanvasTexture;
  lastUsed: number;
  signature: string;
}

const MAX_VIRTUALIZED_TEXTURES = 10;
const MAX_COVER_TEXTURES = 12;
const pageTexturePool = new Map<string, CacheEntry>();
const coverTexturePool = new Map<string, CacheEntry>();
const loadedImages = new Map<string, HTMLImageElement>();

function evictOldestIfNeeded(pool: Map<string, CacheEntry>, maxEntries: number): void {
  if (pool.size <= maxEntries) return;
  const entries = Array.from(pool.entries()).sort((a, b) => a[1].lastUsed - b[1].lastUsed);
  while (pool.size > maxEntries && entries.length > 0) {
    const [key, entry] = entries.shift()!;
    entry.texture.dispose();
    pool.delete(key);
  }
}

export function disposeAllDiaryTextures(): void {
  pageTexturePool.forEach((e) => e.texture.dispose());
  pageTexturePool.clear();
  coverTexturePool.forEach((e) => e.texture.dispose());
  coverTexturePool.clear();
}

function getPageCanvasDimensions(): { width: number; height: number } {
  // 864x1152 (exact 3:4) sits at ~1.05-1.15x texel density on supersampled mobile & desktop,
  // allowing direct LinearFilter sampling with zero blurry mipmap downsampling!
  return { width: 864, height: 1152 };
}

function drawProceduralPolaroidArt(
  ctx: CanvasRenderingContext2D,
  preset: string,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (preset === 'window-light') {
    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, '#D9CBB7');
    bg.addColorStop(0.55, '#B7A28A');
    bg.addColorStop(1, '#7D6A58');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = 'rgba(255, 244, 222, 0.65)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.14, y + h * 0.22);
    ctx.lineTo(x + w * 0.72, y + h * 0.14);
    ctx.lineTo(x + w * 0.88, y + h * 0.84);
    ctx.lineTo(x + w * 0.26, y + h * 0.92);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(95, 76, 60, 0.45)';
    ctx.lineWidth = w * 0.03;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.44, y + h * 0.16);
    ctx.lineTo(x + w * 0.58, y + h * 0.88);
    ctx.moveTo(x + w * 0.18, y + h * 0.56);
    ctx.lineTo(x + w * 0.82, y + h * 0.48);
    ctx.stroke();
  } else if (preset === 'dusk-train') {
    const sky = ctx.createLinearGradient(x, y, x, y + h);
    sky.addColorStop(0, '#2C3144');
    sky.addColorStop(0.55, '#6C5562');
    sky.addColorStop(0.82, '#C88D70');
    sky.addColorStop(1, '#262126');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#1E1A1E';
    ctx.fillRect(x, y + h * 0.74, w, h * 0.26);
    for (let i = 0; i < 9; i++) {
      const bx = x + w * (0.1 + i * 0.1);
      const by = y + h * (0.68 + ((i * 7) % 5) * 0.03);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 170, 0.58)' : 'rgba(220, 140, 110, 0.48)';
      ctx.beginPath();
      ctx.arc(bx, by, 4 + (i % 3) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (preset === 'warm-tea') {
    const bg = ctx.createRadialGradient(
      x + w * 0.45,
      y + h * 0.4,
      w * 0.05,
      x + w * 0.5,
      y + h * 0.5,
      w * 0.8
    );
    bg.addColorStop(0, '#DFC4A2');
    bg.addColorStop(0.6, '#A37B59');
    bg.addColorStop(1, '#584031');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#EAE2D6';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.38, y + h * 0.58, w * 0.22, h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8F5B3C';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.38, y + h * 0.58, w * 0.16, h * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#D9CFC1';
    ctx.beginPath();
    ctx.ellipse(x + w * 0.72, y + h * 0.42, w * 0.16, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (preset === 'coastal-fog') {
    const sky = ctx.createLinearGradient(x, y, x, y + h);
    sky.addColorStop(0, '#B9C4CC');
    sky.addColorStop(0.55, '#DCE2E4');
    sky.addColorStop(0.6, '#8D9FA9');
    sky.addColorStop(1, '#4C5E6A');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = 'rgba(72, 86, 98, 0.55)';
    ctx.beginPath();
    ctx.moveTo(x, y + h * 0.58);
    ctx.quadraticCurveTo(x + w * 0.35, y + h * 0.46, x + w * 0.68, y + h * 0.56);
    ctx.lineTo(x + w, y + h * 0.58);
    ctx.lineTo(x, y + h * 0.58);
    ctx.fill();
  } else if (preset === 'cedar-bench') {
    const bg = ctx.createLinearGradient(x, y, x + w, y + h);
    bg.addColorStop(0, '#C7A27A');
    bg.addColorStop(0.6, '#9A724F');
    bg.addColorStop(1, '#5D4029');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = 'rgba(60, 38, 22, 0.3)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + (h / 10) * i);
      ctx.lineTo(x + w, y + (h / 10) * i + 6);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(246, 226, 190, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + w * 0.55, y + h * 0.52, w * 0.18, 0.2, Math.PI * 1.6);
    ctx.stroke();
  } else {
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, '#CAD0D4');
    bg.addColorStop(0.55, '#E4D8CC');
    bg.addColorStop(1, '#6E7466');
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#3B4237';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const sx = x + w * (0.28 + i * 0.14);
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.quadraticCurveTo(sx - 8, y + h * 0.6, sx + 12, y + h * 0.35);
      ctx.stroke();
    }
  }

  // Soft diagonal analog photograph sheen
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h * 0.7);
  sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
  sheen.addColorStop(0.38, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(26, 20, 14, 0.24)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  ctx.restore();
}

function drawPolaroidOnPage(
  ctx: CanvasRenderingContext2D,
  photo: PolaroidPhoto,
  canvasW: number,
  canvasH: number,
  onImageReady?: () => void
): void {
  const frameW = Math.round(canvasW * 0.44);
  const frameH = Math.round(frameW * 1.18);
  const pad = Math.round(frameW * 0.068);
  const imgW = frameW - pad * 2;
  const imgH = Math.round(frameW * 0.84);

  const cx = photo.x * canvasW;
  const cy = photo.y * canvasH;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((photo.rotation * Math.PI) / 180);

  // Soft realistic cast shadow beneath Polaroid card
  ctx.save();
  ctx.shadowColor = 'rgba(30, 23, 17, 0.28)';
  ctx.shadowBlur = Math.round(canvasW * 0.024);
  ctx.shadowOffsetX = Math.round(canvasW * 0.006);
  ctx.shadowOffsetY = Math.round(canvasW * 0.013);
  ctx.fillStyle = '#FCFBF7';
  ctx.fillRect(-frameW / 2, -frameH / 2, frameW, frameH);
  ctx.restore();

  ctx.strokeStyle = 'rgba(130, 118, 104, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-frameW / 2, -frameH / 2, frameW, frameH);

  const imgX = -frameW / 2 + pad;
  const imgY = -frameH / 2 + pad;

  if (photo.dataUrl.startsWith(PROCEDURAL_POLAROID_PREFIX)) {
    const preset = photo.dataUrl.slice(PROCEDURAL_POLAROID_PREFIX.length);
    drawProceduralPolaroidArt(ctx, preset, imgX, imgY, imgW, imgH);
  } else {
    const cached = loadedImages.get(photo.dataUrl);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      const srcAspect = cached.naturalWidth / cached.naturalHeight;
      const dstAspect = imgW / imgH;
      let sx = 0;
      let sy = 0;
      let sw = cached.naturalWidth;
      let sh = cached.naturalHeight;
      if (srcAspect > dstAspect) {
        sw = cached.naturalHeight * dstAspect;
        sx = (cached.naturalWidth - sw) / 2;
      } else {
        sh = cached.naturalWidth / dstAspect;
        sy = (cached.naturalHeight - sh) / 2;
      }
      ctx.drawImage(cached, sx, sy, sw, sh, imgX, imgY, imgW, imgH);
    } else {
      ctx.fillStyle = '#E5DFD5';
      ctx.fillRect(imgX, imgY, imgW, imgH);
      if (!cached && typeof Image !== 'undefined') {
        const img = new Image();
        img.onload = () => {
          onImageReady?.();
        };
        img.src = photo.dataUrl;
        loadedImages.set(photo.dataUrl, img);
      }
    }
  }

  // Subtle recessed inner photo border
  ctx.strokeStyle = 'rgba(40, 32, 24, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(imgX, imgY, imgW, imgH);

  if (photo.caption) {
    ctx.fillStyle = '#433C35';
    ctx.font = `italic ${Math.round(canvasW * 0.022)}px "Fraunces", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const captionY = frameH / 2 - (frameH - imgH - pad) * 0.48;
    ctx.fillText(photo.caption.slice(0, 42), 0, captionY, frameW - pad * 2);
  }

  // Translucent warm archival masking tape strip with subtle torn edge serration
  ctx.save();
  ctx.translate(0, -frameH / 2 - 2);
  ctx.rotate(-0.055);
  const tapeW = frameW * 0.4;
  const tapeH = frameW * 0.115;
  ctx.fillStyle = 'rgba(228, 214, 188, 0.78)';
  ctx.beginPath();
  ctx.moveTo(-tapeW / 2, -tapeH / 2);
  ctx.lineTo(tapeW / 2, -tapeH / 2);
  ctx.lineTo(tapeW / 2 - 4, -tapeH / 6);
  ctx.lineTo(tapeW / 2 + 2, tapeH / 6);
  ctx.lineTo(tapeW / 2 - 2, tapeH / 2);
  ctx.lineTo(-tapeW / 2 + 2, tapeH / 2);
  ctx.lineTo(-tapeW / 2 - 2, tapeH / 6);
  ctx.lineTo(-tapeW / 2 + 3, -tapeH / 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(170, 152, 124, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (lines.length >= maxLines) break;
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
  }
  return lines.slice(0, maxLines);
}

function paintDiaryPageCanvas(
  canvas: HTMLCanvasElement,
  page: DiaryPage,
  side: 'left' | 'right',
  pageNumber: number,
  onImageReady?: () => void
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Full opaque archival cotton-rag paper base (no alpha-cutout stair-stepping on 3D page edges)
  const paperGrad = ctx.createLinearGradient(0, 0, w, h);
  paperGrad.addColorStop(0, '#FFFDF9');
  paperGrad.addColorStop(0.55, '#FCF8F0');
  paperGrad.addColorStop(1, '#F6EFE2');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, w, h);

  // Whisper-light cotton paper speckles (never competing with ink)
  for (let i = 0; i < 320; i++) {
    const px = (((i * 197 + pageNumber * 53) % 997) / 997) * w;
    const py = (((i * 353 + pageNumber * 71) % 991) / 991) * h;
    ctx.fillStyle =
      i % 4 === 0 ? 'rgba(130, 114, 94, 0.04)' : 'rgba(168, 152, 130, 0.025)';
    ctx.fillRect(px, py, 2, 1.5);
  }

  // Generous inner margin clears the spine gutter & silk bookmark cleanly
  const marginInner = Math.round(w * 0.13);
  const marginOuter = Math.round(w * 0.072);
  const leftMargin = side === 'right' ? marginInner : marginOuter;
  const rightMargin = side === 'right' ? marginOuter : marginInner;
  const contentW = w - leftMargin - rightMargin;

  // Header metadata row — solid dark espresso, crisp uniform sans-serif strokes
  const topY = Math.round(h * 0.076);
  ctx.fillStyle = '#181410';
  ctx.font = `700 ${Math.round(w * 0.032)}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const metaText = `${page.date.toUpperCase()}  ·  ${page.mood.toUpperCase()}`;
  ctx.fillText(metaText, leftMargin, topY, contentW);

  ctx.strokeStyle = 'rgba(56, 46, 36, 0.34)';
  ctx.lineWidth = Math.max(1.6, w * 0.002);
  ctx.beginPath();
  ctx.moveTo(leftMargin, topY + Math.round(h * 0.02));
  ctx.lineTo(w - rightMargin, topY + Math.round(h * 0.02));
  ctx.stroke();

  // Page Heading — bold obsidian editorial serif, wrapped up to 2 clean lines
  let headingEndY = Math.round(h * 0.15);
  if (page.heading) {
    const headFontPx = Math.round(w * 0.06);
    const headLineH = Math.round(headFontPx * 1.18);
    ctx.fillStyle = '#050403';
    ctx.strokeStyle = 'rgba(5, 4, 3, 0.38)';
    ctx.lineWidth = Math.max(0.75, w * 0.0009);
    ctx.lineJoin = 'round';
    ctx.font = `700 ${headFontPx}px "Fraunces", Georgia, serif`;
    ctx.textAlign = 'left';
    const headingLines = wrapLines(ctx, page.heading, contentW, 2);
    const firstHeadY = Math.round(h * 0.16);
    headingLines.forEach((hLine, idx) => {
      const y = firstHeadY + idx * headLineH;
      ctx.strokeText(hLine, leftMargin, y, contentW);
      ctx.fillText(hLine, leftMargin, y, contentW);
      headingEndY = y;
    });
  }

  // Subtle archival paper guides
  const hasPhotos = page.photos && page.photos.length > 0;
  const bodyTopY = Math.max(Math.round(h * 0.236), headingEndY + Math.round(h * 0.066));
  const lineH = Math.round(h * (hasPhotos ? 0.052 : 0.057));
  const bottomLimitY = Math.round(h * 0.896);

  if (page.paperStyle === 'ruled') {
    ctx.strokeStyle = 'rgba(116, 102, 86, 0.14)';
    ctx.lineWidth = Math.max(1, w * 0.0012);
    for (let ly = bodyTopY + Math.round(lineH * 0.26); ly < bottomLimitY; ly += lineH) {
      ctx.beginPath();
      ctx.moveTo(leftMargin, ly);
      ctx.lineTo(w - rightMargin, ly);
      ctx.stroke();
    }
  } else {
    ctx.strokeStyle = 'rgba(116, 102, 86, 0.12)';
    ctx.lineWidth = Math.max(1, w * 0.0012);
    ctx.strokeRect(
      leftMargin - 10,
      Math.round(h * 0.114),
      contentW + 20,
      Math.round(h * 0.796)
    );
  }

  // Body prose — uniform-stroke Plus Jakarta Sans 600 in pure obsidian black so every letter stays 100% solid & crystal-clear on phones
  const availableBodyH = (hasPhotos ? Math.round(h * 0.62) : bottomLimitY) - bodyTopY;
  const maxBodyLines = Math.max(4, Math.min(hasPhotos ? 7 : 11, Math.floor(availableBodyH / lineH) + 1));
  const bodyFontPx = Math.round(w * (hasPhotos ? 0.043 : 0.047));
  ctx.fillStyle = '#050403';
  ctx.strokeStyle = 'rgba(5, 4, 3, 0.26)';
  ctx.lineWidth = Math.max(0.55, w * 0.00065);
  ctx.lineJoin = 'round';
  ctx.font = `600 ${bodyFontPx}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  const lines = wrapLines(ctx, page.body || '', contentW, maxBodyLines);
  lines.forEach((line, idx) => {
    const yPos = bodyTopY + idx * lineH;
    ctx.strokeText(line, leftMargin, yPos, contentW);
    ctx.fillText(line, leftMargin, yPos, contentW);
  });

  if (hasPhotos) {
    page.photos.forEach((photo) => {
      const adjustedPhoto = {
        ...photo,
        y: Math.max(0.76, photo.y),
      };
      drawPolaroidOnPage(ctx, adjustedPhoto, w, h, onImageReady);
    });
  }

  // Crisp page number footer
  ctx.fillStyle = '#1E1914';
  ctx.font = `700 ${Math.round(w * 0.031)}px "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textAlign = side === 'right' ? 'right' : 'left';
  const footerX = side === 'right' ? w - rightMargin : leftMargin;
  ctx.fillText(String(pageNumber).padStart(2, '0'), footerX, Math.round(h * 0.946));

  // Realistic curved spine gutter ambient occlusion shadow (kept strictly in inner gutter)
  const gutterW = Math.round(w * 0.13);
  const gutterGrad =
    side === 'right'
      ? ctx.createLinearGradient(0, 0, gutterW, 0)
      : ctx.createLinearGradient(w, 0, w - gutterW, 0);
  gutterGrad.addColorStop(0, 'rgba(28, 20, 14, 0.34)');
  gutterGrad.addColorStop(0.24, 'rgba(30, 22, 15, 0.14)');
  gutterGrad.addColorStop(0.58, 'rgba(32, 24, 17, 0.04)');
  gutterGrad.addColorStop(1, 'rgba(32, 24, 17, 0)');
  ctx.fillStyle = gutterGrad;
  if (side === 'right') {
    ctx.fillRect(0, 0, gutterW, h);
  } else {
    ctx.fillRect(w - gutterW, 0, gutterW, h);
  }

  // Subtle deckled fore-edge trim border
  ctx.strokeStyle = 'rgba(116, 98, 78, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
}

export function getOrBuildPageTexture(
  page: DiaryPage,
  side: 'left' | 'right',
  pageNumber: number,
  maxAnisotropy: number,
  onAsyncImageUpdate?: () => void
): THREE.CanvasTexture {
  const key = `${page.id}-${side}-${pageNumber}`;
  const signature = JSON.stringify({
    h: page.heading,
    b: page.body,
    d: page.date,
    m: page.mood,
    s: page.paperStyle,
    p: page.photos.map(
      (ph) => `${ph.id}:${ph.caption}:${ph.x}:${ph.y}:${ph.rotation}:${ph.dataUrl.length}`
    ),
  });

  const existing = pageTexturePool.get(key);
  if (existing && existing.signature === signature) {
    existing.lastUsed = Date.now();
    return existing.texture;
  }

  if (existing) {
    existing.texture.dispose();
    pageTexturePool.delete(key);
  }

  const { width, height } = getPageCanvasDimensions();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  // Disable blurry trilinear mipmap downsampling (which turns thin text gray on mobile screens)
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const repaint = () => {
    paintDiaryPageCanvas(canvas, page, side, pageNumber, repaint);
    texture.needsUpdate = true;
    onAsyncImageUpdate?.();
  };

  paintDiaryPageCanvas(canvas, page, side, pageNumber, repaint);
  texture.needsUpdate = true;

  // Repaint automatically once Google Fonts (Lora, Fraunces, JetBrains Mono) finish loading
  if (typeof document !== 'undefined' && document.fonts && document.fonts.status !== 'loaded') {
    document.fonts.ready.then(() => {
      if (pageTexturePool.get(key)?.texture === texture) {
        repaint();
      }
    });
  }

  pageTexturePool.set(key, {
    texture,
    lastUsed: Date.now(),
    signature,
  });
  evictOldestIfNeeded(pageTexturePool, MAX_VIRTUALIZED_TEXTURES);

  return texture;
}

/**
 * High-realism foil-debossed hardcover texture with authentic edge wear patina,
 * blind-tooled spine hinge groove, fine stitching/inset frame, and crisp typography.
 */
export function getOrBuildCoverTexture(
  book: DiaryBook,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const key = `cover-${book.id}`;
  const signature = `${book.title}|${book.penName}|${book.coverColor}|${book.foilColor}|${book.primaryMood}|${book.coverMaterial}`;
  const existing = coverTexturePool.get(key);
  if (existing && existing.signature === signature) {
    existing.lastUsed = Date.now();
    return existing.texture;
  }
  if (existing) {
    existing.texture.dispose();
    coverTexturePool.delete(key);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 850;
  const ctx = canvas.getContext('2d')!;

  // Rich base color
  ctx.fillStyle = book.coverColor;
  ctx.fillRect(0, 0, 640, 850);

  // Subtle organic material surface grain & patina directly in cover albedo
  const patinaGrad = ctx.createRadialGradient(340, 380, 60, 320, 425, 520);
  patinaGrad.addColorStop(0, 'rgba(255, 248, 236, 0.075)');
  patinaGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
  patinaGrad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = patinaGrad;
  ctx.fillRect(0, 0, 640, 850);

  // Realistic material-specific micro-texture overlay
  if (book.coverMaterial === 'linen') {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 850; y += 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(640, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.045)';
    for (let x = 0; x < 640; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 850);
      ctx.stroke();
    }
  } else if (book.coverMaterial === 'kraft') {
    for (let i = 0; i < 900; i++) {
      const fx = ((i * 233) % 639);
      const fy = ((i * 419) % 849);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(54, 40, 26, 0.09)' : 'rgba(255, 246, 232, 0.05)';
      ctx.fillRect(fx, fy, (i % 4) + 1, 1.5);
    }
  } else {
    // Leather subtle edge burnishing & organic pore mottling
    for (let i = 0; i < 600; i++) {
      const fx = (i * 199) % 639;
      const fy = (i * 383) % 849;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 238, 215, 0.035)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Deep French-joint bookbinding hinge groove along the left spine edge
  const hingeGrad = ctx.createLinearGradient(0, 0, 68, 0);
  hingeGrad.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
  hingeGrad.addColorStop(0.32, 'rgba(0, 0, 0, 0.14)');
  hingeGrad.addColorStop(0.46, 'rgba(0, 0, 0, 0.42)');
  hingeGrad.addColorStop(0.54, 'rgba(255, 245, 228, 0.14)');
  hingeGrad.addColorStop(0.75, 'rgba(0, 0, 0, 0.04)');
  hingeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hingeGrad;
  ctx.fillRect(0, 0, 68, 850);

  // Subtle blind-debossed inset rectangular plate
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 3;
  ctx.strokeRect(86, 76, 482, 698);
  ctx.strokeStyle = book.foilColor;
  ctx.globalAlpha = 0.48;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(88, 78, 478, 694);
  ctx.restore();

  // Inner corner hairline framing
  ctx.save();
  ctx.strokeStyle = book.foilColor;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1;
  ctx.strokeRect(102, 92, 450, 666);
  ctx.restore();

  // Foil text helper with subtle debossed dark drop-shadow above-left
  const drawDebossedFoil = (
    text: string,
    x: number,
    y: number,
    maxW?: number,
    alpha = 0.96
  ) => {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillText(text, x - 1, y - 1.5, maxW);
    ctx.fillStyle = book.foilColor;
    ctx.globalAlpha = alpha;
    ctx.fillText(text, x, y, maxW);
    ctx.restore();
  };

  ctx.textAlign = 'center';

  // Top year mark
  ctx.font = '500 22px "JetBrains Mono", monospace';
  drawDebossedFoil('2026  ·  UNSPOKEN', 328, 158, 400, 0.9);

  // Editorial serif title
  ctx.font = '500 50px "Fraunces", Georgia, serif';
  const titleLines = wrapLines(ctx, book.title, 410, 3);
  const startY = 342 - (titleLines.length - 1) * 30;
  titleLines.forEach((line, idx) => {
    drawDebossedFoil(line, 328, startY + idx * 64, 420, 0.98);
  });

  // Fine foil divider rule
  ctx.save();
  ctx.fillStyle = book.foilColor;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(274, startY + titleLines.length * 64 + 14, 108, 2);
  ctx.restore();

  // Primary Mood
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  drawDebossedFoil(book.primaryMood, 328, startY + titleLines.length * 64 + 62, 380, 0.86);

  // Pen name
  ctx.font = '400 20px "JetBrains Mono", monospace';
  drawDebossedFoil(book.penName.toUpperCase(), 328, 712, 400, 0.82);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;

  coverTexturePool.set(key, {
    texture,
    lastUsed: Date.now(),
    signature,
  });
  evictOldestIfNeeded(coverTexturePool, MAX_COVER_TEXTURES);
  return texture;
}

const proceduralPreviewCache = new Map<string, string>();

/**
 * Resolves either a sanitized user data URL or a procedural:// seeded photo key
 * into an image src string suitable for 2D modal previews.
 */
export function renderPolaroidPreviewDataUrl(dataUrl: string): string {
  if (!dataUrl.startsWith(PROCEDURAL_POLAROID_PREFIX)) {
    return dataUrl;
  }
  const cached = proceduralPreviewCache.get(dataUrl);
  if (cached) return cached;

  const preset = dataUrl.slice(PROCEDURAL_POLAROID_PREFIX.length);
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawProceduralPolaroidArt(ctx, preset, 0, 0, 480, 480);
  }
  const rendered = canvas.toDataURL('image/jpeg', 0.9);
  proceduralPreviewCache.set(dataUrl, rendered);
  return rendered;
}

/**
 * Renders a high-resolution (1200x1600) archival keepsake PNG data URL of a single diary page
 * so users can download and keep or share their favorite 2026 reflection.
 */
export function exportPageAsPngDataUrl(
  page: DiaryPage,
  side: 'left' | 'right',
  pageNumber: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 1600;
  paintDiaryPageCanvas(canvas, page, side, pageNumber);
  return canvas.toDataURL('image/png');
}
