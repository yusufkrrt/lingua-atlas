# Security Specification — LinguaAtlas Firestore

## 1. Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}` and its subcollections (`languages`, `sessions`, `vocab`) belongs exclusively to `request.auth.uid == userId`. No cross-user reads or writes are permitted.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate Relational Integrity**: Subcollection writes (`languages`, `sessions`, `vocab`) require the parent `/users/{userId}` document to exist via `exists()`.
4. **Immutable Audit Trail**: Completed practice/placement sessions under `/users/{userId}/sessions/{sessionId}` are write-once (immutable: `allow update: if false`).
5. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Strict Schema & Bounds**: Every string has a `.size()` upper bound, every ID matches `^[a-zA-Z0-9_\-]+$`, arrays (`weakTopics`, `recentPrompts`) are bounded (`<= 10` and `<= 15`), and no shadow keys are permitted (`hasAll` + `hasOnly`, `affectedKeys().hasOnly()`).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Be Denied)
1. **Cross-User Profile Read**: User B calls `get(/users/userA)` -> DENIED.
2. **User Directory Scraping**: User A calls `list(/users)` -> DENIED (no list rule).
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create `/users/userA` -> DENIED.
4. **Identity Spoofing on Create**: User A tries to create `/users/userA` with `{ uid: "userB", ... }` -> DENIED.
5. **Shadow / Ghost Field Injection**: User A creates `/users/userA` with an extra `{ isAdmin: true }` field -> DENIED (`hasOnly`).
6. **Client Timestamp Forgery**: User A creates `/users/userA` with client-supplied `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> DENIED.
7. **Orphan Subcollection Write**: User A creates `/users/userA/languages/ru` before `/users/userA` exists -> DENIED (Master Gate `exists()`).
8. **ID Poisoning**: User A tries to write `/users/userA/languages/invalid!id$%with#chars` or 200-char ID -> DENIED (`isValidId`).
9. **Array Exhaustion**: User A writes `weakTopics` with 25 entries or invalid non-string first element -> DENIED.
10. **Immutable Session Tampering**: User A attempts `update` on `/users/userA/sessions/sess_1` to inflate `scorePercent` to 100 -> DENIED (`allow update: if false`).
11. **Value Poisoning on Update**: User A updates `/users/userA/vocab/v1` with `{ mastery: "godmode", updatedAt: request.time }` -> DENIED (`isValidVocabItem` enum gate).
12. **Immutable Field Mutation**: User A updates `/users/userA/languages/ru` trying to change `createdAt` or `userId` -> DENIED (`affectedKeys().hasOnly` + immutability check).
