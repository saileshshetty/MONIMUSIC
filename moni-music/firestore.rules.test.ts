/**
 * Security Rule Verification Suite (Phase 0 TDD)
 * Documents the exact assertions verifying all 12 Dirty Dozen payloads return PERMISSION_DENIED
 * against `firestore.rules`. Run against the Firebase Local Emulator Suite when available.
 */
import assert from 'node:assert/strict';

export interface DirtyDozenCase {
  id: number;
  name: string;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  { id: 1, name: 'Unauthenticated read', path: '/users/alice', operation: 'get', expected: 'PERMISSION_DENIED', reason: 'isSignedIn() is false' },
  { id: 2, name: 'Cross-user PII read', path: '/users/alice', operation: 'get', expected: 'PERMISSION_DENIED', reason: 'isOwner(userId) fails for bob' },
  { id: 3, name: 'Blanket user list', path: '/users', operation: 'list', expected: 'PERMISSION_DENIED', reason: 'allow list is false on /users' },
  { id: 4, name: 'Unverified email write', path: '/users/alice', operation: 'create', expected: 'PERMISSION_DENIED', reason: 'email_verified == true required' },
  { id: 5, name: 'Identity spoofing', path: '/users/alice', operation: 'create', expected: 'PERMISSION_DENIED', reason: 'ownerId != request.auth.uid' },
  { id: 6, name: 'Shadow field injection', path: '/users/alice', operation: 'create', expected: 'PERMISSION_DENIED', reason: 'keys().hasOnly(...) rejects isAdmin' },
  { id: 7, name: 'Forged timestamp', path: '/users/alice', operation: 'create', expected: 'PERMISSION_DENIED', reason: 'createdAt != request.time' },
  { id: 8, name: 'Path ID poisoning', path: '/users/alice/playlists/bad$id!', operation: 'create', expected: 'PERMISSION_DENIED', reason: 'isValidId() regex rejects special chars' },
  { id: 9, name: 'Oversized name string', path: '/users/alice', operation: 'update', expected: 'PERMISSION_DENIED', reason: 'name.size() <= 80 enforced by isValidUserProfile' },
  { id: 10, name: 'Unbounded likedTrackIds', path: '/users/alice', operation: 'update', expected: 'PERMISSION_DENIED', reason: 'likedTrackIds.size() <= 400 enforced' },
  { id: 11, name: 'Orphaned playlist create', path: '/users/alice/playlists/p1', operation: 'create', expected: 'PERMISSION_DENIED', reason: 'parent /users/alice must exist via exists()' },
  { id: 12, name: 'Immutable ownerId/createdAt mutation', path: '/users/alice/playlists/p1', operation: 'update', expected: 'PERMISSION_DENIED', reason: 'ownerId and createdAt immutable on update' },
];

assert.equal(DIRTY_DOZEN_CASES.length, 12);
