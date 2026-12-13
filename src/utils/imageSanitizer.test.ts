import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  inspectImageMagicBytes,
  sanitizePlainText,
  validateImageFileMetadata,
  MAX_IMAGE_BYTES,
} from './imageSanitizer.ts';

describe('imageSanitizer security pipeline', () => {
  it('accepts valid JPEG, PNG, and WebP magic bytes', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
    assert.equal(inspectImageMagicBytes(jpeg).valid, true);
    assert.equal(inspectImageMagicBytes(jpeg).detectedMime, 'image/jpeg');

    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
    assert.equal(inspectImageMagicBytes(png).valid, true);
    assert.equal(inspectImageMagicBytes(png).detectedMime, 'image/png');

    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    assert.equal(inspectImageMagicBytes(webp).valid, true);
    assert.equal(inspectImageMagicBytes(webp).detectedMime, 'image/webp');
  });

  it('rejects SVG, HTML, JS, and GIF headers even if disguised', () => {
    const svg = new TextEncoder().encode('<svg onload="alert(1)"></svg>');
    assert.equal(inspectImageMagicBytes(svg).valid, false);

    const html = new TextEncoder().encode('<!DOCTYPE html><script>alert(1)</script>');
    assert.equal(inspectImageMagicBytes(html).valid, false);

    const gif = new TextEncoder().encode('GIF89a......');
    assert.equal(inspectImageMagicBytes(gif).valid, false);
  });

  it('rejects disallowed extensions, MIME types, and files over 5 MB', () => {
    assert.equal(validateImageFileMetadata({ name: 'hack.svg', type: 'image/svg+xml', size: 120 }).valid, false);
    assert.equal(validateImageFileMetadata({ name: 'payload.html', type: 'image/png', size: 120 }).valid, false);
    assert.equal(validateImageFileMetadata({ name: 'anim.gif', type: 'image/gif', size: 120 }).valid, false);
    assert.equal(
      validateImageFileMetadata({ name: 'huge.jpg', type: 'image/jpeg', size: MAX_IMAGE_BYTES + 1 }).valid,
      false
    );
    assert.equal(validateImageFileMetadata({ name: 'photo.webp', type: 'image/webp', size: 12000 }).valid, true);
  });

  it('strips HTML tags and script schemes from plain text', () => {
    const clean = sanitizePlainText('<script>alert(1)</script>Hello javascript:void(0) <b>2026</b>', {
      maxLength: 100,
    });
    assert.equal(clean.includes('<script>'), false);
    assert.equal(clean.includes('javascript:'), false);
    assert.equal(clean.includes('Hello'), true);
  });
});
