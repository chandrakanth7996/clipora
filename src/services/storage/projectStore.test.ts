import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import {
  UnsupportedProjectError,
  clearProject,
  loadProject,
  saveProject,
  toStoredAsset,
  type StoredProject,
} from '@/services/storage/projectStore';
import type { Clip, MediaAsset } from '@/types/project';

function asset(id = 'a1', name = 'holiday.mp4'): MediaAsset {
  return {
    id,
    name,
    mimeType: 'video/mp4',
    sizeBytes: 4,
    durationSec: 12,
    width: 1920,
    height: 1080,
    hasAudio: true,
    source: new Blob(['abcd'], { type: 'video/mp4' }),
    objectUrl: `blob:${id}`,
    posterUrl: '',
  };
}

function clip(id: string, assetId = 'a1'): Clip {
  return { id, assetId, sourceInSec: 0, sourceOutSec: 5 };
}

function project(overrides: Partial<StoredProject> = {}): StoredProject {
  return {
    version: 2,
    savedAt: new Date().toISOString(),
    projectName: 'Holiday',
    aspectRatio: '16:9',
    clips: [clip('c1')],
    assets: [toStoredAsset(asset())],
    mediaSaved: true,
    ...overrides,
  };
}

/** Opens the database the way the app does, for assertions about its contents. */
function openRaw(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = version ? indexedDB.open('clipora', version) : indexedDB.open('clipora');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function mediaKeys(db: IDBDatabase): Promise<IDBValidKey[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('media', 'readonly');
    const request = tx.objectStore('media').getAllKeys();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

beforeEach(async () => {
  await clearProject();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('toStoredAsset', () => {
  it('keeps the file itself and drops the object URL', () => {
    const stored = toStoredAsset(asset());
    expect(stored.blob).toBeInstanceOf(Blob);
    expect(stored).not.toHaveProperty('objectUrl');
  });
});

describe('project storage', () => {
  it('round-trips a project, media included', async () => {
    const result = await saveProject(project());
    expect(result.outcome).toBe('full');
    expect(result.mediaWritten).toBe(1);

    const loaded = await loadProject();
    expect(loaded?.projectName).toBe('Holiday');
    expect(loaded?.aspectRatio).toBe('16:9');
    expect(loaded?.clips).toHaveLength(1);
    // fake-indexeddb does not clone Blob contents the way a browser does, so
    // this asserts the record survives; blob fidelity is covered by the e2e
    // recovery test, which reloads a real page.
    expect(loaded?.assets[0].blob).toBeTruthy();
    expect(loaded?.mediaSaved).toBe(true);
  });

  it('returns null when nothing has been saved', async () => {
    expect(await loadProject()).toBeNull();
  });

  it('overwrites the previous project rather than stacking them', async () => {
    await saveProject(project());
    await saveProject(project({ projectName: 'Second' }));
    expect((await loadProject())?.projectName).toBe('Second');
  });

  it('clears on request', async () => {
    await saveProject(project());
    await clearProject();
    expect(await loadProject()).toBeNull();
  });
});

describe('repeated autosaves', () => {
  it('writes the media once and never again', async () => {
    const first = await saveProject(project());
    expect(first.mediaWritten).toBe(1);

    const second = await saveProject(project({ projectName: 'Renamed' }));
    expect(second.outcome).toBe('full');
    expect(second.mediaWritten).toBe(0);

    const third = await saveProject(project({ projectName: 'Renamed twice' }));
    expect(third.mediaWritten).toBe(0);
  });

  it('keeps one media record for a file used by two clips', async () => {
    const shared = project({
      clips: [clip('c1'), clip('c2')],
      assets: [toStoredAsset(asset())],
    });

    const result = await saveProject(shared);
    expect(result.mediaWritten).toBe(1);

    const db = await openRaw();
    expect(await mediaKeys(db)).toHaveLength(1);
    db.close();

    const loaded = await loadProject();
    expect(loaded?.clips).toHaveLength(2);
    expect(loaded?.assets).toHaveLength(1);
  });

  it('drops the media of an asset the project no longer references', async () => {
    await saveProject(project());
    await saveProject(project({ clips: [], assets: [] }));

    const db = await openRaw();
    expect(await mediaKeys(db)).toHaveLength(0);
    db.close();
  });

  it('survives a large blob without rewriting it', async () => {
    const big = new Blob([new Uint8Array(2 * 1024 * 1024)], { type: 'video/mp4' });
    const large = project({
      assets: [{ ...toStoredAsset(asset()), blob: big, sizeBytes: big.size }],
    });

    expect((await saveProject(large)).mediaWritten).toBe(1);
    expect((await saveProject(large)).mediaWritten).toBe(0);
    expect((await loadProject())?.assets[0].sizeBytes).toBe(big.size);
  });
});

describe('failure handling', () => {
  it('reports failure when the database cannot be opened', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked');
    });

    const result = await saveProject(project());
    expect(result.outcome).toBe('failed');
    expect(result.mediaWritten).toBe(0);
  });

  it('falls back to structure only when the media write is refused', async () => {
    await saveProject(project({ projectName: 'Before' }));

    const originalPut = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      value: unknown,
      key?: IDBValidKey,
    ) {
      if (value instanceof Blob) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return originalPut.call(this, value as never, key as never);
    } as typeof IDBObjectStore.prototype.put);

    // a new asset id, so a blob write is actually attempted
    const result = await saveProject(
      project({
        projectName: 'After',
        clips: [clip('c9', 'a9')],
        assets: [toStoredAsset(asset('a9', 'second.mp4'))],
      }),
    );
    expect(result.outcome).toBe('structure-only');

    const loaded = await loadProject();
    expect(loaded?.projectName).toBe('After');
    expect(loaded?.mediaSaved).toBe(false);
  });

  it('leaves the previous good save intact when the whole transaction fails', async () => {
    await saveProject(project({ projectName: 'Good' }));

    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('boom', 'UnknownError');
    });

    const result = await saveProject(project({ projectName: 'Bad' }));
    expect(result.outcome).toBe('failed');

    // the earlier project is still readable
    const loaded = await loadProject();
    expect(loaded?.projectName).toBe('Good');
  });
});

describe('format versioning', () => {
  it('refuses a record written by a newer format', async () => {
    const db = await openRaw();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(
        { version: 99, projectName: 'Future', assets: [], clips: [] },
        'current',
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();

    await expect(loadProject()).rejects.toBeInstanceOf(UnsupportedProjectError);
  });

  it('migrates a version 1 record, moving its blobs out of the project', async () => {
    // start from nothing: opening version 1 against a version 2 database fails
    await new Promise<void>((resolve) => {
      const request = indexedDB.deleteDatabase('clipora');
      request.onsuccess = request.onerror = request.onblocked = () => resolve();
    });

    // build a version 1 database by hand, exactly as the old code wrote it
    const old = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('clipora', 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains('projects')) {
          request.result.createObjectStore('projects');
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    await new Promise<void>((resolve, reject) => {
      const tx = old.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(
        {
          version: 1,
          savedAt: new Date().toISOString(),
          projectName: 'Legacy',
          aspectRatio: '16:9',
          clips: [clip('c1')],
          assets: [{ ...toStoredAsset(asset()), blob: new Blob(['x']) }],
          mediaSaved: true,
        },
        'current',
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    old.close();

    const loaded = await loadProject();
    expect(loaded?.projectName).toBe('Legacy');
    expect(loaded?.version).toBe(2);
    expect(loaded?.assets[0].blob).toBeTruthy();
  });
});
