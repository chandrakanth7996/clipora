import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearProject,
  loadProject,
  saveProject,
  toStoredAsset,
  type StoredProject,
} from '@/services/storage/projectStore';
import type { MediaAsset } from '@/types/project';

const asset: MediaAsset = {
  id: 'a1',
  name: 'holiday.mp4',
  mimeType: 'video/mp4',
  sizeBytes: 4,
  durationSec: 12,
  width: 1920,
  height: 1080,
  hasAudio: true,
  source: new Blob(['abcd'], { type: 'video/mp4' }),
  objectUrl: 'blob:a1',
  posterUrl: 'data:image/jpeg;base64,AAAA',
};

function project(): StoredProject {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    projectName: 'Holiday',
    aspectRatio: '9:16',
    clips: [{ id: 'c1', assetId: 'a1', sourceInSec: 1, sourceOutSec: 6 }],
    assets: [toStoredAsset(asset)],
    mediaSaved: true,
  };
}

beforeEach(async () => {
  await clearProject();
});

describe('toStoredAsset', () => {
  it('keeps the file itself and drops the object URL', () => {
    const stored = toStoredAsset(asset);
    expect(stored.blob).toBe(asset.source);
    expect(stored).not.toHaveProperty('objectUrl');
  });
});

describe('project storage', () => {
  it('round-trips a project, media included', async () => {
    const outcome = await saveProject(project());
    expect(outcome).toBe('full');

    const loaded = await loadProject();
    expect(loaded?.projectName).toBe('Holiday');
    expect(loaded?.aspectRatio).toBe('9:16');
    expect(loaded?.clips).toHaveLength(1);
    // fake-indexeddb does not clone Blob contents the way a browser does, so
    // this asserts the record survives; real blob fidelity is checked in the
    // browser test (save → reload → restore).
    expect(loaded?.assets[0].blob).toBeTruthy();
    expect(loaded?.mediaSaved).toBe(true);
  });

  it('returns null when nothing has been saved', async () => {
    expect(await loadProject()).toBeNull();
  });

  it('overwrites the previous project rather than stacking them', async () => {
    await saveProject(project());
    await saveProject({ ...project(), projectName: 'Second' });
    expect((await loadProject())?.projectName).toBe('Second');
  });

  it('clears on request', async () => {
    await saveProject(project());
    await clearProject();
    expect(await loadProject()).toBeNull();
  });
});
