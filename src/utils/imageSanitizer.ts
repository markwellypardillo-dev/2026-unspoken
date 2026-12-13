export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_DIMENSION = 1024;

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

export const BLOCKED_EXTENSIONS = new Set([
  '.svg',
  '.svgz',
  '.html',
  '.htm',
  '.xhtml',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.gif',
  '.xml',
  '.pdf',
  '.exe',
  '.sh',
]);

export type ValidImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export interface MagicByteValidationResult {
  valid: boolean;
  detectedMime?: ValidImageFormat;
  error?: string;
}

export interface SanitizedImageResult {
  dataUrl: string;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  byteSize: number;
}

/**
 * Inspects actual binary magic bytes of a file buffer.
 * Accepts ONLY JPEG (FF D8 FF), PNG (89 50 4E 47 0D 0A 1A 0A), and WebP (RIFF....WEBP).
 * Rejects SVG, HTML, JS, GIF, or polyglot headers regardless of declared MIME type.
 */
export function inspectImageMagicBytes(bytes: Uint8Array): MagicByteValidationResult {
  if (!bytes || bytes.length < 12) {
    return {
      valid: false,
      error: 'File is too small or unreadable to be a valid JPEG, PNG, or WebP photograph.',
    };
  }

  const asciiPrefix = String.fromCharCode(...bytes.slice(0, 12)).trimStart().toLowerCase();
  if (
    asciiPrefix.startsWith('<') ||
    asciiPrefix.startsWith('gif8') ||
    asciiPrefix.startsWith('function') ||
    asciiPrefix.startsWith('import ') ||
    asciiPrefix.startsWith('export ')
  ) {
    return {
      valid: false,
      error: 'Unsupported or unsafe file signature detected. Only JPEG, PNG, and WebP photos are allowed.',
    };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valid: true, detectedMime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { valid: true, detectedMime: 'image/png' };
  }

  // WebP: RIFF (52 49 46 46) at 0..3 and WEBP (57 45 42 50) at 8..11
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valid: true, detectedMime: 'image/webp' };
  }

  return {
    valid: false,
    error: 'Unrecognized binary image header. Only authentic JPEG, PNG, and WebP images are accepted.',
  };
}

/**
 * Validates file name extension, declared MIME type, and file size before binary parsing.
 */
export function validateImageFileMetadata(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const lowerName = file.name.trim().toLowerCase();
  const dotIndex = lowerName.lastIndexOf('.');
  const extension = dotIndex >= 0 ? lowerName.slice(dotIndex) : '';

  if (BLOCKED_EXTENSIONS.has(extension)) {
    return {
      valid: false,
      error: `Files ending in "${extension}" are blocked for security. Please upload a JPEG, PNG, or WebP photo.`,
    };
  }

  if (!ALLOWED_IMAGE_EXTENSIONS.has(extension)) {
    return {
      valid: false,
      error: 'Unsupported file extension. Please choose a .jpg, .jpeg, .png, or .webp photograph.',
    };
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    return {
      valid: false,
      error: 'Unsupported file type. Only image/jpeg, image/png, and image/webp are accepted.',
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'The selected image file is empty.' };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image exceeds the 5 MB limit. Please select a smaller photograph.',
    };
  }

  return { valid: true };
}

/**
 * Full browser-side hardened pipeline:
 * 1. Validate extension, MIME, and 5 MB limit
 * 2. Read and verify binary magic bytes
 * 3. Decode via createImageBitmap (zero DOM/SVG parsing)
 * 4. Redraw onto a sandboxed offscreen canvas capped at MAX_IMAGE_DIMENSION
 * 5. Re-encode to clean WebP (or JPEG fallback), stripping EXIF & polyglot bytes
 */
export async function sanitizeAndReencodeImage(file: File): Promise<SanitizedImageResult> {
  const metaCheck = validateImageFileMetadata(file);
  if (!metaCheck.valid) {
    throw new Error(metaCheck.error);
  }

  const headerSlice = await file.slice(0, 16).arrayBuffer();
  const magicCheck = inspectImageMagicBytes(new Uint8Array(headerSlice));
  if (!magicCheck.valid || !magicCheck.detectedMime) {
    throw new Error(magicCheck.error || 'Invalid binary image header.');
  }

  const declared = file.type.toLowerCase();
  if (declared !== magicCheck.detectedMime) {
    throw new Error(
      `File signature (${magicCheck.detectedMime}) does not match declared file type (${declared}). Upload rejected.`
    );
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('Could not decode image pixels safely. Please try a different photo.');
  }

  try {
    const srcW = bitmap.width;
    const srcH = bitmap.height;
    if (srcW < 8 || srcH < 8) {
      throw new Error('Image dimensions are too small.');
    }

    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(srcW, srcH));
    const targetW = Math.max(1, Math.round(srcW * scale));
    const targetH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Unable to initialize image processing canvas.');
    }

    ctx.fillStyle = '#F7F4EE';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (b) => {
          if (b && b.type === 'image/webp') {
            resolve(b);
          } else {
            canvas.toBlob((jpegBlob) => resolve(jpegBlob), 'image/jpeg', 0.78);
          }
        },
        'image/webp',
        0.78
      );
    });

    if (!blob) {
      throw new Error('Failed to re-encode clean photograph.');
    }

    const mimeType: 'image/webp' | 'image/jpeg' =
      blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Failed to read encoded photograph.'));
        }
      };
      reader.onerror = () => reject(new Error('Failed to serialize clean photograph.'));
      reader.readAsDataURL(blob);
    });

    return {
      dataUrl,
      mimeType,
      width: targetW,
      height: targetH,
      byteSize: blob.size,
    };
  } finally {
    bitmap.close();
  }
}

/**
 * Strictly sanitizes all user text as plain text.
 */
export function sanitizePlainText(
  input: string,
  options: { maxLength?: number; multiline?: boolean } = {}
): string {
  const { maxLength = 2000, multiline = false } = options;
  if (typeof input !== 'string') return '';

  let clean = input.replace(/\0/g, '');
  clean = clean.replace(/<[^>]*>/g, '');
  clean = clean.replace(/\b(?:javascript|vbscript|data)\s*:/gi, '');

  if (multiline) {
    clean = clean.replace(/[^\S\r\n]+/g, ' ');
    clean = clean.replace(/\r\n/g, '\n');
    clean = clean.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
    clean = clean.replace(/\n{4,}/g, '\n\n\n');
  } else {
    clean = clean.replace(/[\r\n\t]+/g, ' ');
    clean = clean.replace(/[\u0000-\u001F\u007F]/g, '');
    clean = clean.replace(/\s{2,}/g, ' ');
  }

  return clean.trim().slice(0, maxLength);
}
