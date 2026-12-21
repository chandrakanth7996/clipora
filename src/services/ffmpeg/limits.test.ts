import { describe, expect, it } from 'vitest';
import {
  HARD_LOAD_BYTES,
  WARN_DURATION_SEC,
  WARN_LOAD_BYTES,
  estimateExportLoad,
} from '@/services/ffmpeg/limits';
import type { Clip, MediaAsset } from '@/types/project';

const clip: Clip = { id: 'c1', assetId: 'a1', sourceInSec: 0, sourceOutSec: 60 };

function asset(sizeBytes: number, id = 'a1'): MediaAsset {
  return {
    id,
    name: `${id}.mp4`,
    mimeType: 'video/mp4',
    sizeBytes,
    durationSec: 60,
    width: 1920,
    height: 1080,
    hasAudio: true,
    source: new Blob(['x']),
    objectUrl: `blob:${id}`,
    posterUrl: '',
  };
}

describe('estimateExportLoad', () => {
  it('is quiet for a small project', () => {
    const load = estimateExportLoad([clip], [asset(10 * 1024 * 1024)]);
    expect(load.level).toBe('ok');
    expect(load.message).toBeNull();
  });

  it('warns past the soft limit', () => {
    const load = estimateExportLoad([clip], [asset(WARN_LOAD_BYTES + 1)]);
    expect(load.level).toBe('warn');
    expect(load.message).toMatch(/slow|memory/i);
  });

  it('blocks past the hard limit', () => {
    const load = estimateExportLoad([clip], [asset(HARD_LOAD_BYTES + 1)]);
    expect(load.level).toBe('block');
    expect(load.message).toMatch(/past what this browser can encode/i);
  });

  it('warns about a long project even when the files are small', () => {
    const long: Clip = { ...clip, sourceOutSec: WARN_DURATION_SEC + 60 };
    const load = estimateExportLoad([long], [asset(1024)]);
    expect(load.level).toBe('warn');
    expect(load.message).toMatch(/minutes/i);
  });

  it('counts a repeated source once', () => {
    const second: Clip = { id: 'c2', assetId: 'a1', sourceInSec: 0, sourceOutSec: 10 };
    const load = estimateExportLoad([clip, second], [asset(1000)]);
    expect(load.inputBytes).toBe(1000);
  });

  it('ignores clips whose media is gone', () => {
    const load = estimateExportLoad([clip], []);
    expect(load.inputBytes).toBe(0);
    expect(load.level).toBe('ok');
  });
});
