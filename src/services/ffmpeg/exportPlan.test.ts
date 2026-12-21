import { describe, expect, it } from 'vitest';
import { buildExportPlan, outputDimensions } from '@/services/ffmpeg/exportPlan';
import type { Clip, MediaAsset } from '@/types/project';

function asset(overrides: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: 'a1',
    name: 'clip.mp4',
    mimeType: 'video/mp4',
    sizeBytes: 1000,
    durationSec: 10,
    width: 1920,
    height: 1080,
    hasAudio: true,
    source: new Blob(['x']),
    objectUrl: 'blob:a1',
    posterUrl: '',
    ...overrides,
  };
}

function clip(overrides: Partial<Clip> = {}): Clip {
  return { id: 'c1', assetId: 'a1', sourceInSec: 0, sourceOutSec: 5, ...overrides };
}

describe('outputDimensions', () => {
  it('uses the full 1080p frame for a 1080p source', () => {
    expect(outputDimensions('16:9', [asset()])).toEqual({ width: 1920, height: 1080 });
  });

  it('does not upscale a 720p source', () => {
    expect(
      outputDimensions('16:9', [asset({ width: 1280, height: 720 })]),
    ).toEqual({ width: 1280, height: 720 });
  });

  it('follows the best source when sizes are mixed', () => {
    expect(
      outputDimensions('16:9', [
        asset({ id: 'small', width: 640, height: 360 }),
        asset({ id: 'big', width: 1280, height: 720 }),
      ]),
    ).toEqual({ width: 1280, height: 720 });
  });

  it('caps at 1080 on the short side for portrait', () => {
    expect(outputDimensions('9:16', [asset({ width: 1080, height: 1920 })])).toEqual({
      width: 1080,
      height: 1920,
    });
    expect(outputDimensions('9:16', [asset({ width: 1280, height: 720 })])).toEqual({
      width: 720,
      height: 1280,
    });
  });

  it('is square for 1:1', () => {
    expect(outputDimensions('1:1', [asset()])).toEqual({ width: 1080, height: 1080 });
  });

  it('always returns even numbers, which yuv420p requires', () => {
    const { width, height } = outputDimensions('9:16', [
      asset({ width: 1079, height: 1921 }),
    ]);
    expect(width % 2).toBe(0);
    expect(height % 2).toBe(0);
  });
});

describe('buildExportPlan', () => {
  it('refuses an empty timeline', () => {
    expect(() => buildExportPlan([], [asset()], '16:9')).toThrow(/nothing on the timeline/i);
  });

  it('refuses a clip whose media is gone', () => {
    expect(() =>
      buildExportPlan([clip({ assetId: 'missing' })], [asset()], '16:9'),
    ).toThrow(/no longer loaded/i);
  });

  it('adds one input per clip and one filter chain per clip', () => {
    const plan = buildExportPlan([clip({ id: 'c1' }), clip({ id: 'c2' })], [asset()], '16:9');
    expect(plan.args.filter((a) => a === '-i')).toHaveLength(2);

    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('[0:v]trim=start=0.000:end=5.000');
    expect(graph).toContain('[1:v]trim=start=0.000:end=5.000');
    expect(graph).toContain('concat=n=2:v=1:a=1[outv][outa]');
  });

  it('writes a repeated source only once and reuses its name', () => {
    const plan = buildExportPlan([clip({ id: 'c1' }), clip({ id: 'c2' })], [asset()], '16:9');
    expect(plan.inputs).toHaveLength(1);
    const inputs = plan.args.filter((arg) => arg.startsWith('src'));
    expect(new Set(inputs).size).toBe(1);
  });

  it('uses the source audio when the asset has a track', () => {
    const plan = buildExportPlan([clip()], [asset({ hasAudio: true })], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('[0:a]atrim=');
    expect(graph).not.toContain('anullsrc');
  });

  it('fills silence when the asset has no audio, so the join still works', () => {
    const plan = buildExportPlan([clip()], [asset({ hasAudio: false })], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('anullsrc=channel_layout=stereo');
    expect(graph).toContain('atrim=start=0:end=5.000');
  });

  it('lets a probed audio result override the browser guess', () => {
    const plan = buildExportPlan([clip()], [asset({ hasAudio: true })], '16:9', {
      audioById: new Map([['a1', false]]),
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('anullsrc');
  });

  it('produces an H.264/AAC MP4 with faststart', () => {
    const plan = buildExportPlan([clip()], [asset()], '16:9', { outputName: 'out.mp4' });
    expect(plan.args).toEqual(expect.arrayContaining(['libx264', 'aac', 'yuv420p', '+faststart']));
    expect(plan.args[plan.args.length - 1]).toBe('out.mp4');
  });

  it('reports the timeline duration', () => {
    const plan = buildExportPlan([clip({ sourceInSec: 2, sourceOutSec: 9 })], [asset()], '16:9');
    expect(plan.durationSec).toBe(7);
  });
});
