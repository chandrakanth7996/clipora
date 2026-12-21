import type {
  AspectRatio,
  Clip,
  MediaAsset,
  MusicTrack,
  TextOverlay,
  Transition,
} from '@/types/project';

const DB_NAME = 'clipora';
const DB_VERSION = 2;
const PROJECTS = 'projects';
const MEDIA = 'media';
const KEY = 'current';

/** What is written for one asset: everything except the file itself. */
export interface StoredAssetMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  posterUrl: string;
}

/** What the rest of the app sees: metadata plus the file, if it survived. */
export interface StoredAsset extends StoredAssetMeta {
  blob: Blob | null;
}

export interface StoredProject {
  version: 1 | 2;
  savedAt: string;
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  overlays?: TextOverlay[];
  music?: MusicTrack | null;
  transitions?: Transition[];
  assets: StoredAsset[];
  mediaSaved: boolean;
}

/** The project record as written to disk: no blobs. */
interface StoredProjectRecord {
  version: 2;
  savedAt: string;
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  overlays?: TextOverlay[];
  music?: MusicTrack | null;
  transitions?: Transition[];
  assets: StoredAssetMeta[];
  mediaSaved: boolean;
}

export type SaveOutcome = 'full' | 'structure-only' | 'failed';

export interface SaveResult {
  outcome: SaveOutcome;
  /** How many media files this save actually had to write. Zero on a repeat save. */
  mediaWritten: number;
}

export class UnsupportedProjectError extends Error {
  constructor(version: unknown) {
    super(
      `This project was saved by a newer version of Clipora (format ${String(version)}). ` +
        'Update the app to open it.',
    );
    this.name = 'UnsupportedProjectError';
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const tx = request.transaction;
      if (!db.objectStoreNames.contains(PROJECTS)) db.createObjectStore(PROJECTS);
      if (!db.objectStoreNames.contains(MEDIA)) db.createObjectStore(MEDIA);

      // Version 1 kept every blob inline in the project record. Move them out
      // so later saves stop rewriting them.
      if (event.oldVersion === 1 && tx) {
        const cursorRequest = tx.objectStore(PROJECTS).openCursor();
        cursorRequest.onsuccess = () => {
          const cursor = cursorRequest.result;
          if (!cursor) return;

          const value = cursor.value as StoredProject & { assets?: Array<StoredAsset> };
          if (Array.isArray(value?.assets)) {
            const media = tx.objectStore(MEDIA);
            const assets = value.assets.map((asset) => {
              const { blob, ...meta } = asset;
              if (blob) media.put(blob, asset.id);
              return meta;
            });
            cursor.update({ ...value, version: 2, assets });
          }
          cursor.continue();
        };
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB failed'));
  });
}

function run<T>(
  db: IDBDatabase,
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => Promise<T> | T,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result: T;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    Promise.resolve(work(tx)).then(
      (value) => {
        result = value;
      },
      (error: unknown) => {
        try {
          tx.abort();
        } catch {
          // already finished
        }
        reject(error);
      },
    );
  });
}

function request<T>(source: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    source.onsuccess = () => resolve(source.result);
    source.onerror = () => reject(source.error ?? new Error('IndexedDB request failed'));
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
 * Saves the project.
 *
 * The project record is small and rewritten each time; media files are written
 * once, when their id first appears, and deleted when the project stops using
 * them. That is the difference between a 200 MB project re-cloning every blob on
 * each keystroke and one that does not.
 *
 * On a quota error the structure is kept and the media dropped, so the timeline
 * can still be recovered without the files.
 */
export async function saveProject(project: StoredProject): Promise<SaveResult> {
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return { outcome: 'failed', mediaWritten: 0 };
  }

  const record: StoredProjectRecord = {
    version: 2,
    savedAt: project.savedAt,
    projectName: project.projectName,
    aspectRatio: project.aspectRatio,
    clips: project.clips,
    overlays: project.overlays,
    music: project.music ?? null,
    transitions: project.transitions,
    assets: project.assets.map(({ blob: _blob, ...meta }) => meta),
    mediaSaved: project.mediaSaved,
  };

  const writeMedia = async (
    tx: IDBTransaction,
    assets: StoredAsset[],
  ): Promise<number> => {
    const media = tx.objectStore(MEDIA);
    const existing = new Set(await request(media.getAllKeys()));
    const wanted = new Set(assets.map((asset) => asset.id));

    let written = 0;
    for (const asset of assets) {
      if (asset.blob && !existing.has(asset.id)) {
        media.put(asset.blob, asset.id);
        written += 1;
      }
    }
    for (const key of existing) {
      if (!wanted.has(String(key))) media.delete(key);
    }
    return written;
  };

  try {
    const mediaWritten = await run(db, [PROJECTS, MEDIA], 'readwrite', async (tx) => {
      const written = await writeMedia(tx, project.assets);
      tx.objectStore(PROJECTS).put(record, KEY);
      return written;
    });
    return { outcome: 'full', mediaWritten };
  } catch {
    try {
      const mediaWritten = await run(db, [PROJECTS, MEDIA], 'readwrite', async (tx) => {
        const written = await writeMedia(
          tx,
          project.assets.map((asset) => ({ ...asset, blob: null })),
        );
        tx.objectStore(PROJECTS).put({ ...record, mediaSaved: false }, KEY);
        return written;
      });
      return { outcome: 'structure-only', mediaWritten };
    } catch {
      return { outcome: 'failed', mediaWritten: 0 };
    }
  } finally {
    db.close();
  }
}

/**
 * Reads the saved project and re-attaches each media file.
 * Throws `UnsupportedProjectError` when the record comes from a newer format.
 */
export async function loadProject(): Promise<StoredProject | null> {
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return null;
  }

  try {
    const record = await run(db, [PROJECTS, MEDIA], 'readonly', async (tx) => {
      const stored = (await request(
        tx.objectStore(PROJECTS).get(KEY),
      )) as StoredProjectRecord | StoredProject | undefined;
      if (!stored) return null;

      if (stored.version !== 1 && stored.version !== 2) {
        throw new UnsupportedProjectError((stored as { version: unknown }).version);
      }

      const media = tx.objectStore(MEDIA);
      const assets: StoredAsset[] = [];
      for (const asset of stored.assets as Array<StoredAssetMeta & { blob?: Blob | null }>) {
        const blob =
          'blob' in asset && asset.blob
            ? (asset.blob as Blob)
            : ((await request(media.get(asset.id))) as Blob | undefined) ?? null;
        const { blob: _inline, ...meta } = asset as StoredAssetMeta & { blob?: Blob | null };
        assets.push({ ...meta, blob });
      }

      return { ...stored, assets } as StoredProject;
    });

    return record;
  } catch (error) {
    if (error instanceof UnsupportedProjectError) throw error;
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
    await run(db, [PROJECTS, MEDIA], 'readwrite', (tx) => {
      tx.objectStore(PROJECTS).delete(KEY);
      tx.objectStore(MEDIA).clear();
    });
  } catch {
    // Nothing to recover from; the next save overwrites it anyway.
  } finally {
    db.close();
  }
}
