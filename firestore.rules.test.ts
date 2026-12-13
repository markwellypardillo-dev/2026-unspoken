import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, it } from 'node:test';
import {
  buildMonotonicProof,
  buildPublicDiaryFirestoreFields,
  generateWriteSecret,
  mapFirestoreDocToDiaryBook,
} from './src/services/cloudDiarySync.ts';
import { createDefaultPersonalDiary } from './src/services/diaryService.ts';

const RULES_TEXT = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const BLUEPRINT = JSON.parse(
  fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8')
);

describe('Firestore live sync schema, security rules & Dirty Dozen invariants', () => {
  it('enforces global default-deny, unreadable diarySecrets, and atomic monotonic-nonce proofs in firestore.rules', () => {
    assert.ok(RULES_TEXT.includes("rules_version = '2';"));
    assert.ok(RULES_TEXT.includes('match /{document=**} {\n      allow read, write: if false;'));
    assert.ok(RULES_TEXT.includes('allow get, list, delete: if false;'));
    assert.ok(RULES_TEXT.includes('incoming().nonce > existing().nonce'));
    assert.ok(RULES_TEXT.includes("incoming().proof == existing().secret + '_' + string(incoming().nonce)"));
    assert.ok(RULES_TEXT.includes('hasAtomicOwnershipProof(diaryId, existing().ownerId)'));
    assert.ok(RULES_TEXT.includes("allow list: if existing().visibility == 'public';"));
    assert.ok(RULES_TEXT.includes('data.keys().hasOnly(['));
    assert.ok(RULES_TEXT.includes('incoming().createdAt == request.time'));
    assert.ok(RULES_TEXT.includes('incoming().updatedAt == request.time'));
  });

  it('keeps firebase-blueprint.json synchronized with every field produced by buildPublicDiaryFirestoreFields', () => {
    const guest = {
      guestId: 'guest-sister1234',
      fingerprintHash: 'abc123',
      penName: 'Sister',
      createdAt: new Date().toISOString(),
    };
    const diary = createDefaultPersonalDiary(guest);
    diary.visibility = 'public';
    diary.title = '<b>My 2026 Book</b>';
    diary.coverColor = 'not-a-hex';
    diary.soundtrack = {
      videoId: 'jfKfPfyJRdk',
      title: 'Lofi Study Beats',
      startSeconds: 12,
    };

    const fields = buildPublicDiaryFirestoreFields(diary);
    const blueprintRequired: string[] = BLUEPRINT.entities.PublicDiary.required;

    // Every non-server-generated required key is present with clean sanitized values
    for (const key of blueprintRequired) {
      if (key === 'resonanceCount' || key === 'createdAt' || key === 'updatedAt') continue;
      assert.ok(key in fields, `Missing blueprint key: ${key}`);
    }

    assert.equal(fields.visibility, 'public');
    assert.equal(fields.title, 'My 2026 Book'); // HTML stripped
    assert.match(fields.coverColor, /^#[0-9a-fA-F]{6}$/);
    assert.match(fields.foilColor, /^#[0-9a-fA-F]{6}$/);
    assert.ok(fields.spreads.length >= 1 && fields.spreads.length <= 12);
    assert.equal(fields.soundtrack?.videoId, 'jfKfPfyJRdk');
  });

  it('generates valid high-entropy device secrets and monotonic proofs matching firestore.rules regex', () => {
    const secret = generateWriteSecret();
    assert.ok(secret.length >= 24 && secret.length <= 128);
    assert.match(secret, /^[a-zA-Z0-9_-]+$/);

    const proof0 = buildMonotonicProof(secret, 0);
    const proof1 = buildMonotonicProof(secret, 1734091234567);
    assert.equal(proof0, `${secret}_0`);
    assert.equal(proof1, `${secret}_1734091234567`);
    assert.notEqual(proof0, proof1);
  });

  it('maps live Firestore documents cleanly into DiaryBook objects for other visitors', () => {
    const mapped = mapFirestoreDocToDiaryBook('diary-guest-sister', {
      id: 'diary-guest-sister',
      ownerId: 'guest-sister',
      penName: 'Sister',
      title: 'Letters From Home',
      subtitle: '2026 thoughts',
      coverMaterial: 'linen',
      coverColor: '#2B3A31',
      foilColor: '#E8D8BE',
      primaryMood: 'Grateful',
      visibility: 'public',
      ambientSoundscape: 'rain',
      soundtrack: null,
      resonanceCount: 3,
      spreads: createDefaultPersonalDiary({
        guestId: 'guest-sister',
        fingerprintHash: 'xyz',
        penName: 'Sister',
        createdAt: new Date().toISOString(),
      }).spreads,
      createdAt: '2026-12-13T10:00:00.000Z',
      updatedAt: '2026-12-13T10:05:00.000Z',
    });

    assert.equal(mapped.penName, 'Sister');
    assert.equal(mapped.title, 'Letters From Home');
    assert.equal(mapped.visibility, 'public');
    assert.equal(mapped.resonanceBase, 3);
    assert.equal(mapped.spreads.length, 1);
  });
});
