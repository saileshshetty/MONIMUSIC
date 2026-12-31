import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { LanguageId, Playlist, PlaylistFolder, UserProfile } from '../types/music';

// Initialize Firebase using explicit firestoreDatabaseId (never rely on default)
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Startup connectivity verification
export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeToAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<UserProfile> {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Music Listener').slice(0, 80);
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'MM';

  return {
    name: displayName,
    email: (user.email || 'listener@monimusic.free').slice(0, 160),
    initials,
    signedInAt: Date.now(),
    cloudSyncEnabled: true,
    lastSyncedAt: Date.now(),
  };
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await signOut(auth);
  }
}

export interface CloudLibrarySnapshot {
  profile: UserProfile;
  selectedLanguages: LanguageId[];
  selectedArtistIds: string[];
  likedTrackIds: string[];
  downloadedTrackIds: string[];
  theme: 'dark' | 'light';
  playlists: Playlist[];
  folders: PlaylistFolder[];
}

function clampString(val: string, min: number, max: number, fallback: string): string {
  const trimmed = (val || '').trim();
  if (trimmed.length < min) return fallback.slice(0, max);
  return trimmed.slice(0, max);
}

function clampStringList(arr: string[], maxLen: number): string[] {
  return Array.from(new Set(arr.filter((x) => typeof x === 'string' && x.length > 0))).slice(0, maxLen);
}

function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'item';
}

export async function loadUserLibraryFromCloud(uid: string): Promise<CloudLibrarySnapshot | null> {
  const safeUid = sanitizeDocId(uid);
  const userPath = `users/${safeUid}`;
  let snap;
  try {
    snap = await getDoc(doc(db, 'users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
  if (!snap.exists()) return null;

  const data = snap.data() as Record<string, unknown>;
  const playlists: Playlist[] = [];
  const folders: PlaylistFolder[] = [];

  const plPath = `users/${safeUid}/playlists`;
  try {
    const plQuery = query(
      collection(db, 'users', safeUid, 'playlists'),
      where('ownerId', '==', safeUid),
      limit(100)
    );
    const plSnap = await getDocs(plQuery);
    plSnap.forEach((docSnap) => {
      const p = docSnap.data() as Record<string, unknown>;
      playlists.push({
        id: docSnap.id,
        name: String(p.name || 'Playlist'),
        description: String(p.description || ''),
        trackIds: Array.isArray(p.trackIds) ? (p.trackIds as string[]) : [],
        isCollaborative: Boolean(p.isCollaborative),
        folderId: typeof p.folderId === 'string' ? p.folderId : undefined,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        palette: ['#065f46', '#4c1d95'],
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, plPath);
  }

  const fldPath = `users/${safeUid}/folders`;
  try {
    const fldQuery = query(
      collection(db, 'users', safeUid, 'folders'),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const fldSnap = await getDocs(fldQuery);
    fldSnap.forEach((docSnap) => {
      const f = docSnap.data() as Record<string, unknown>;
      folders.push({
        id: docSnap.id,
        name: String(f.name || 'Folder'),
        createdAt: Date.now(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, fldPath);
  }

  return {
    profile: {
      name: String(data.name || 'Music Listener'),
      email: String(data.email || 'listener@monimusic.free'),
      initials: String(data.initials || 'MM'),
      signedInAt: Date.now(),
      cloudSyncEnabled: Boolean(data.cloudSyncEnabled ?? true),
      lastSyncedAt: Date.now(),
    },
    selectedLanguages: Array.isArray(data.selectedLanguages)
      ? (data.selectedLanguages as LanguageId[])
      : ['tamil', 'telugu', 'hindi'],
    selectedArtistIds: Array.isArray(data.selectedArtistIds)
      ? (data.selectedArtistIds as string[])
      : [],
    likedTrackIds: Array.isArray(data.likedTrackIds) ? (data.likedTrackIds as string[]) : [],
    downloadedTrackIds: Array.isArray(data.downloadedTrackIds)
      ? (data.downloadedTrackIds as string[])
      : [],
    theme: data.theme === 'light' ? 'light' : 'dark',
    playlists,
    folders,
  };
}

export async function saveUserProfileToCloud(
  uid: string,
  payload: {
    profile: UserProfile;
    selectedLanguages: LanguageId[];
    selectedArtistIds: string[];
    likedTrackIds: string[];
    downloadedTrackIds: string[];
    theme: 'dark' | 'light';
  }
): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const path = `users/${safeUid}`;
  const ref = doc(db, 'users', safeUid);

  const bounded = {
    name: clampString(payload.profile.name, 1, 80, 'Music Listener'),
    email: clampString(payload.profile.email, 3, 160, 'listener@monimusic.free'),
    initials: clampString(payload.profile.initials, 1, 4, 'MM'),
    selectedLanguages: clampStringList(payload.selectedLanguages, 8),
    selectedArtistIds: clampStringList(payload.selectedArtistIds, 150),
    likedTrackIds: clampStringList(payload.likedTrackIds, 400),
    downloadedTrackIds: clampStringList(payload.downloadedTrackIds, 400),
    cloudSyncEnabled: Boolean(payload.profile.cloudSyncEnabled),
    theme: payload.theme === 'light' ? 'light' : 'dark',
  };

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        ...bounded,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...bounded,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePlaylistToCloud(uid: string, playlist: Playlist): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safePid = sanitizeDocId(playlist.id);
  const path = `users/${safeUid}/playlists/${safePid}`;
  const ref = doc(db, 'users', safeUid, 'playlists', safePid);

  const baseData: Record<string, unknown> = {
    name: clampString(playlist.name, 1, 100, 'Playlist'),
    description: clampString(playlist.description || '', 0, 300, ''),
    trackIds: clampStringList(playlist.trackIds, 500),
    isCollaborative: Boolean(playlist.isCollaborative),
  };
  if (playlist.folderId) {
    baseData.folderId = clampString(playlist.folderId, 0, 128, '');
  }

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        ...baseData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...baseData,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePlaylistFromCloud(uid: string, playlistId: string): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safePid = sanitizeDocId(playlistId);
  const path = `users/${safeUid}/playlists/${safePid}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'playlists', safePid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveFolderToCloud(uid: string, folder: PlaylistFolder): Promise<void> {
  const safeUid = sanitizeDocId(uid);
  const safeFid = sanitizeDocId(folder.id);
  const path = `users/${safeUid}/folders/${safeFid}`;
  const ref = doc(db, 'users', safeUid, 'folders', safeFid);

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        name: clampString(folder.name, 1, 80, 'Folder'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: clampString(folder.name, 1, 80, 'Folder'),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
