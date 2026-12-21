import 'fake-indexeddb/auto';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearProject, saveProject, toStoredAsset } from '@/services/storage/projectStore';
import { useProjectRestore, surveyProject } from '@/features/project/useProjectRestore';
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
  posterUrl: '',
};

function stored(blob: Blob | null) {
  return {
    version: 1 as const,
    savedAt: new Date().toISOString(),
    projectName: 'Holiday',
    aspectRatio: '16:9' as const,
    clips: [
      { id: 'c1', assetId: 'a1', sourceInSec: 0, sourceOutSec: 5 },
      { id: 'c2', assetId: 'gone', sourceInSec: 0, sourceOutSec: 5 },
    ],
    assets: [{ ...toStoredAsset(asset), blob }],
    mediaSaved: blob !== null,
  };
}

beforeEach(async () => {
  await clearProject();
});

describe('surveyProject', () => {
  it('counts what a restore would bring back without touching the blobs', () => {
    const survey = surveyProject(stored(new Blob(['abcd'])));
    expect(survey.clipCount).toBe(1);
    expect(survey.lostClips).toBe(1);
    expect(survey.assetCount).toBe(1);
  });

  it('reports every clip lost when no media was kept', () => {
    const survey = surveyProject(stored(null));
    expect(survey.clipCount).toBe(0);
    expect(survey.lostClips).toBe(2);
    expect(survey.assetCount).toBe(0);
  });
});

describe('useProjectRestore', () => {
  it('offers the saved project without creating object URLs', async () => {
    await saveProject(stored(new Blob(['abcd'], { type: 'video/mp4' })));
    const createUrl = vi.spyOn(URL, 'createObjectURL');

    const { result } = renderHook(() => useProjectRestore());
    await waitFor(() => expect(result.current.offer).not.toBeNull());

    // Reading the offer must not pin the media in memory; only Restore may.
    expect(createUrl).not.toHaveBeenCalled();
    expect(result.current.offer?.clipCount).toBe(1);
    createUrl.mockRestore();
  });
});
