# Moni Music Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Owner-Only PII Isolation**: `/users/{userId}` stores `email`, `name`, and `initials`. Only the authenticated user with `request.auth.uid == userId` may `get`, `create`, `update`, or `delete` their own document. Blanket `list` on `/users` is denied.
2. **Verified Email Requirement**: Every write (`create`, `update`, `delete`) requires `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation. `createdAt == request.time` on `create`, and `updatedAt == request.time` on both `create` and `update`.
4. **Master Gate & Relational Sync**: Subcollections `/users/{userId}/playlists/{playlistId}` and `/users/{userId}/folders/{folderId}` require that the parent `/users/{userId}` document exists and matches `request.auth.uid`, and `incoming().ownerId == userId == request.auth.uid`.
5. **Bounded Arrays & Strict Keys**: No shadow/ghost keys allowed (`hasAll` + `hasOnly` on `create`, `affectedKeys().hasOnly(...)` on `update`). All strings and arrays have strict max sizes.
6. **Valid Path IDs**: Single-document operations validate `isValidId(id)` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated read** of `/users/alice`
2. **Cross-user PII read**: Bob attempting `get /users/alice`
3. **Blanket user enumeration**: `list /users` as any signed-in user
4. **Unverified email write**: `create /users/alice` with `email_verified: false`
5. **Identity spoofing**: Bob creating `/users/alice` with `ownerId: "alice"`
6. **Ghost/shadow field injection**: `create /users/alice` with extra `isAdmin: true`
7. **Forged client timestamp**: `create /users/alice` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`
8. **ID poisoning**: `create /users/alice/playlists/invalid$id!with*badchars`
9. **Oversized string DoS**: `update /users/alice` setting `name` to a 200-char string (`> 80`)
10. **Unbounded array DoS**: `update /users/alice` setting `likedTrackIds` to 500 items (`> 400`)
11. **Orphaned subcollection write**: `create /users/alice/playlists/p1` when `/users/alice` does not exist
12. **Immutable field mutation**: `update /users/alice/playlists/p1` altering `ownerId` or `createdAt`
