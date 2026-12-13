# Security Specification: 2026 Unspoken Firestore Live Sync

## 1. Data Invariants
1. **Privacy Isolation**: Private diaries stay strictly on the user's own device (`localStorage`) and are never written to Firestore. `/publicDiaries/{diaryId}` ONLY accepts documents where `visibility == 'public'`.
2. **Unreadable Ownership Proof**: `/diarySecrets/{diaryId}` denies ALL client reads (`allow get, list: if false`) and ALL deletes (`allow delete: if false`). No client can ever extract another guest's ownership secret.
3. **Atomic Ownership Proof (`getAfter` + Monotonic Nonce)**: Every `create`, owner `update`, and `delete` on `/publicDiaries/{diaryId}` MUST atomically pair with a matching `create` or authenticated `update` on `/diarySecrets/{diaryId}` where `incoming().nonce > existing().nonce`, `incoming().proof == existing().secret + '_' + string(incoming().nonce)`, and `updatedAt == request.time`. Partial updates omitting `proof` are mathematically rejected.
4. **Strict Schema & Bounds**: All string fields, hex colors, enums, soundtrack fields, and spread array lengths (`1..12`) are strictly validated inside `isValidPublicDiary(data)` on both `create` and `update`. No shadow/extra keys are permitted (`hasAll` + `hasOnly`).
5. **Immutable Identity & Server Timestamps**: `id`, `ownerId`, `createdAt`, and `visibility` are immutable after creation; `createdAt` and `updatedAt` must equal `request.time`.
6. **Bounded Resonance Action**: Non-owners can ONLY increment or decrement `resonanceCount` by exactly `1` (clamped `>= 0 && <= 1000000`) via `affectedKeys().hasOnly(['resonanceCount'])`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Fail with PERMISSION_DENIED)
1. **Shadow Field Injection**: Create `/publicDiaries/diary-guest-1` with an extra ghost field `{ isAdmin: true }` -> denied by `hasOnly`.
2. **Private Diary Leak**: Create `/publicDiaries/diary-guest-1` with `visibility: "private"` -> denied by `visibility == 'public'`.
3. **ID Poisoning**: Create `/publicDiaries/../../etc` or 200-char doc ID -> denied by `isValidId(diaryId)`.
4. **Mismatched Document ID**: Create `/publicDiaries/diary-a` with `id: "diary-b"` -> denied by `incoming().id == diaryId`.
5. **Client-Forged Timestamp**: Create `/publicDiaries/diary-guest-1` with client timestamp instead of `request.time` -> denied by `createdAt == request.time`.
6. **Orphaned Public Diary (No Lock)**: Create `/publicDiaries/diary-guest-1` without atomically creating `/diarySecrets/diary-guest-1` -> denied by `getAfter` ownership proof check.
7. **Unauthorized Book Overwrite**: Stranger tries to `update` Alice's `/publicDiaries/diary-alice` without knowing Alice's `/diarySecrets/diary-alice.secret` -> denied by `getAfter(...).data.updatedAt == request.time`.
8. **Unauthorized Book Deletion**: Stranger tries to `delete` Alice's `/publicDiaries/diary-alice` -> denied by `getAfter(...).data.updatedAt == request.time`.
9. **Secret Exfiltration**: Attacker calls `get` or `list` on `/diarySecrets/diary-alice` -> denied by `allow read: if false`.
10. **Owner Hijack**: Attempt to modify `ownerId` or `createdAt` during an `update` -> denied by immutability & `affectedKeys().hasOnly`.
11. **Value Poisoning on Resonance**: Attempt to jump `resonanceCount` by `+9999` or set it to `"hacked"` -> denied by `isValidPublicDiary` + delta `+-1` check.
12. **DoS Oversized Payload**: Attempt to write 20 spreads (`spreads.size() > 12`) or a 5,000-char title -> denied by `.size()` bounds.
