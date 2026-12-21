import type {
  AspectRatio,
  Clip,
  MediaAsset,
  MusicTrack,
  TextOverlay,
  Transition,
} from '@/types/project';

const DB_NAME = 'clipora';
const DB_VERSION = 1;
const STORE = 'projects';
const KEY = 'current';

export interface StoredAsset {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  posterUrl: string;
  /** Null when the file was too large to keep. */
  blob: Blob | null;
}

export interface StoredProject {
  version: 1;
  savedAt: string;
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  /** Optional so projects saved before text existed still load. */
  overlays?: TextOverlay[];
  music?: MusicTrack | null;
  transitions?: Transition[];
  assets: StoredAsset[];
  mediaSaved: boolean;
}

export type SaveOutcome = 'full' | 'structure-only' | 'failed';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'));
  });
}

function write(db: IDBDatabase, value: StoredProject): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
  });
}

export function toStoredAsset(asset: MediaAsset): StoredAsset {
  return {
    id: asset.id,
    name: asset.name,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    durationSec: asset.durationSec,
    width: asset.width,
    height: asset.height,
    hasAudio: asset.hasAudio,
    posterUrl: asset.posterUrl,
    blob: asset.source,
  };
}

/**
 * Saves the project. Media is stored alongside it when the browser allows it;
 * on a quota error the structure is kept and the files are dropped, so the
 * timeline can still be recovered without the media.
 */
export async function saveProject(project: StoredProject): Promise<SaveOutcome> {
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return 'failed';
  }

  try {
    await write(db, project);
    return 'full';
  } catch {
    try {
      await write(db, {
        ...project,
        assets: project.assets.map((asset) => ({ ...asset, blob: null })),
        mediaSaved: false,
      });
      return 'structure-only';
    } catch {
      return 'failed';
    }
  } finally {
    db.close();
  }
}

export async function loadProject(): Promise<StoredProject | null> {
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return null;
  }

  try {
    return await new Promise<StoredProject | null>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const request = tx.objectStore(STORE).get(KEY);
      request.onsuccess = () => resolve((request.result as StoredProject) ?? null);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'));
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

export async function clearProject(): Promise<void> {
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return;
  }

  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
    });
  } catch {
    // Nothing to recover from; the next save overwrites it anyway.
  } finally {
    db.close();
  }
}
