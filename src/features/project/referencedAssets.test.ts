import { describe, expect, it } from 'vitest';
import { referencedAssets } from '@/features/project/referencedAssets';
import type { Clip, MediaAsset, MusicTrack } from '@/types/project';

const video = (id: string): MediaAsset => ({
  id,
  name: `${id}.mp4`,
  mimeType: 'video/mp4',
  sizeBytes: 10,
  durationSec: 5,
  width: 1920,
  height: 1080,
  hasAudio: true,
  source: new Blob([]),
  objectUrl: `blob:${id}`,
  posterUrl: '',
});

const audio = (id: string): MediaAsset => ({ ...video(id), kind: 'audio', width: 0, height: 0 });

const clip = (id: string, assetId: string): Clip => ({
  id,
  assetId,
  sourceInSec: 0,
  sourceOutSec: 5,
});

const track: MusicTrack = {
  id: 'm1',
  assetId: 'a1',
  startTime: 0,
  volume: 0.4,
  fadeOutSec: 1,
};

describe('referencedAssets', () => {
  it('keeps an asset a clip still uses', () => {
    const kept = referencedAssets([clip('c1', 'v1')], null, [video('v1')]);
    expect(kept.map((asset) => asset.id)).toEqual(['v1']);
  });

  it('keeps the music asset while the track exists', () => {
    const kept = referencedAssets([], track, [audio('a1')]);
    expect(kept.map((asset) => asset.id)).toEqual(['a1']);
  });

  it('drops the music asset once the track is removed', () => {
    const kept = referencedAssets([], null, [audio('a1')]);
    expect(kept).toEqual([]);
  });

  it('drops a video whose clip was deleted', () => {
    const kept = referencedAssets([], null, [video('v1')]);
    expect(kept).toEqual([]);
  });

  it('keeps one entry when two clips share an asset', () => {
    const kept = referencedAssets([clip('c1', 'v1'), clip('c2', 'v1')], null, [video('v1')]);
    expect(kept).toHaveLength(1);
  });

  it('handles a project with nothing at all', () => {
    expect(referencedAssets([], null, [])).toEqual([]);
  });
});
