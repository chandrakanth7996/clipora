import { describe, expect, it } from 'vitest';
import { buildExportPlan, outputDimensions } from '@/services/ffmpeg/exportPlan';
import type { Clip, MediaAsset, TextOverlay } from '@/types/project';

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
    expect(graph).toContain('[v0][v1]concat=n=2:v=1:a=0[jv1]');
    expect(graph).toContain('[a0][a1]concat=n=2:v=0:a=1[ja1]');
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

describe('text overlays in the export', () => {
  const overlay: TextOverlay = {
    id: 't1',
    text: 'Hello',
    startTime: 1,
    endTime: 4,
    x: 0.5,
    y: 0.5,
    sizePct: 0.07,
    color: '#ffffff',
    weight: 'bold',
    align: 'center',
    background: false,
  };

  it('adds a png input per overlay, after the video inputs', () => {
    const plan = buildExportPlan([clip()], [asset()], '16:9', { overlays: [overlay] });
    expect(plan.overlayInputs).toHaveLength(1);
    expect(plan.overlayInputs[0].name).toBe('text0.png');
    const inputFiles = plan.args.reduce<string[]>((files, arg, index) => {
      if (arg === '-i') files.push(plan.args[index + 1]);
      return files;
    }, []);
    expect(inputFiles).toEqual(['src0.mp4', 'text0.png']);
  });

  it('composites the overlay over the joined sequence with a time window', () => {
    const plan = buildExportPlan([clip()], [asset()], '16:9', { overlays: [overlay] });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain("[v0][1:v]overlay=0:0:enable='between(t,1.000,4.000)'[txt0]");
  });

  it('chains several overlays in order', () => {
    const second: TextOverlay = { ...overlay, id: 't2', startTime: 5, endTime: 7 };
    const plan = buildExportPlan([clip()], [asset()], '16:9', {
      overlays: [overlay, second],
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain("[v0][1:v]overlay=0:0:enable='between(t,1.000,4.000)'[txt0]");
    expect(graph).toContain("[txt0][2:v]overlay=0:0:enable='between(t,5.000,7.000)'[txt1]");
  });

  it('leaves the graph untouched when there is no text', () => {
    const plan = buildExportPlan([clip()], [asset()], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).not.toContain('overlay=');
    expect(graph).not.toContain('concat=');
    expect(plan.overlayInputs).toHaveLength(0);
  });

  it('drops an overlay with no duration', () => {
    const empty: TextOverlay = { ...overlay, endTime: overlay.startTime };
    const plan = buildExportPlan([clip()], [asset()], '16:9', { overlays: [empty] });
    expect(plan.overlayInputs).toHaveLength(0);
  });
});

describe('background music', () => {
  const audioAsset = asset({
    id: 'm1',
    name: 'track.mp3',
    mimeType: 'audio/mpeg',
    width: 0,
    height: 0,
  });

  const track = {
    id: 'music',
    assetId: 'm1',
    startTime: 0,
    volume: 0.4,
    fadeOutSec: 1,
  };

  it('adds a looping music input after the video and text inputs', () => {
    const plan = buildExportPlan([clip()], [asset(), audioAsset], '16:9', { music: track });
    expect(plan.musicInput?.name).toBe('music.mp3');
    const loopIndex = plan.args.indexOf('-stream_loop');
    expect(loopIndex).toBeGreaterThan(-1);
    expect(plan.args[loopIndex + 1]).toBe('-1');
  });

  it('mixes the music under the clip audio and keeps both levels', () => {
    const plan = buildExportPlan([clip()], [asset(), audioAsset], '16:9', { music: track });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('[1:a]volume=0.40,atrim=0:5.000');
    expect(graph).toContain('amix=inputs=2:duration=first:normalize=0[aout]');
    expect(plan.args).toEqual(expect.arrayContaining(['[aout]']));
  });

  it('fades out at the end of the project', () => {
    const plan = buildExportPlan([clip()], [asset(), audioAsset], '16:9', { music: track });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('afade=t=out:st=4.000:d=1.000');
  });

  it('delays the music when it starts later', () => {
    const plan = buildExportPlan([clip()], [asset(), audioAsset], '16:9', {
      music: { ...track, startTime: 1.5 },
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('adelay=1500|1500:all=1');
  });

  it('leaves the audio alone when there is no music', () => {
    const plan = buildExportPlan([clip()], [asset(), audioAsset], '16:9');
    expect(plan.musicInput).toBeNull();
    expect(plan.args).toContain('[a0]');
    expect(plan.args).not.toContain('[aout]');
  });
});

describe('looks, clip volume and export presets', () => {
  it('inserts the look filter before the scale step', () => {
    const plan = buildExportPlan([clip({ look: 'mono' })], [asset()], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('hue=s=0,eq=contrast=1.08,scale=');
  });

  it('leaves the chain alone for the default look', () => {
    const plan = buildExportPlan([clip({ look: 'none' })], [asset()], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).not.toContain('eq=');
  });

  it('applies the clip volume to that clip audio only', () => {
    const plan = buildExportPlan([clip({ volume: 0.5 })], [asset()], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('[0:a]atrim=start=0.000:end=5.000,asetpts=PTS-STARTPTS,volume=0.50,');
  });

  it('omits the volume filter at full level', () => {
    const plan = buildExportPlan([clip({ volume: 1 })], [asset()], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).not.toContain('volume=');
  });

  it('caps the output at the chosen resolution', () => {
    const plan = buildExportPlan([clip()], [asset({ width: 1920, height: 1080 })], '16:9', {
      resolution: '720',
    });
    expect(plan.height).toBe(720);
    expect(plan.width).toBe(1280);
  });

  it('writes the chosen quality into the encoder settings', () => {
    const small = buildExportPlan([clip()], [asset()], '16:9', { quality: 'small' });
    const index = small.args.indexOf('-crf');
    expect(small.args[index + 1]).toBe('28');

    const high = buildExportPlan([clip()], [asset()], '16:9', { quality: 'high' });
    expect(high.args[high.args.indexOf('-crf') + 1]).toBe('18');
  });
});

describe('transitions', () => {
  const second: Clip = { id: 'c2', assetId: 'a1', sourceInSec: 0, sourceOutSec: 5 };
  const transition = { afterClipId: 'c1', type: 'fade' as const, durationSec: 1 };

  it('uses xfade and acrossfade at a boundary that has one', () => {
    const plan = buildExportPlan([clip(), second], [asset()], '16:9', {
      transitions: [transition],
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('[v0][v1]xfade=transition=fade:duration=1.000:offset=4.000[jv1]');
    expect(graph).toContain('[a0][a1]acrossfade=d=1.000:c1=tri:c2=tri[ja1]');
  });

  it('cuts instead of fading where there is no transition', () => {
    const plan = buildExportPlan([clip(), second], [asset()], '16:9');
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('[v0][v1]concat=n=2:v=1:a=0[jv1]');
    expect(graph).not.toContain('xfade');
  });

  it('mixes transitions and cuts in the same timeline', () => {
    const third: Clip = { id: 'c3', assetId: 'a1', sourceInSec: 0, sourceOutSec: 5 };
    const plan = buildExportPlan([clip(), second, third], [asset()], '16:9', {
      transitions: [transition],
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('xfade');
    expect(graph).toContain('[jv1][v2]concat=n=2:v=1:a=0[jv2]');
  });

  it('never overlaps more than half of either clip', () => {
    const short: Clip = { id: 'c2', assetId: 'a1', sourceInSec: 0, sourceOutSec: 0.8 };
    const plan = buildExportPlan([clip(), short], [asset()], '16:9', {
      transitions: [{ ...transition, durationSec: 5 }],
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('duration=0.400');
  });

  it('writes the chosen type into the filter', () => {
    const plan = buildExportPlan([clip(), second], [asset()], '16:9', {
      transitions: [{ ...transition, type: 'wipeleft' }],
    });
    const graph = plan.args[plan.args.indexOf('-filter_complex') + 1];
    expect(graph).toContain('xfade=transition=wipeleft');
  });
});
