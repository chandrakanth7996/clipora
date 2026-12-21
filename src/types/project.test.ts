import { describe, expect, it } from 'vitest';
import {
  clamp,
  clipDuration,
  clipIndexAtTime,
  clipStarts,
  clipVolume,
  lookFor,
  maxTransitionFor,
  musicLevelAt,
  overlayDuration,
  overlayIsActive,
  projectDuration,
  TEXT_POSITIONS,
  type Clip,
  type TextOverlay,
} from '@/types/project';

const clip = (inSec: number, outSec: number, id = 'c'): Clip => ({
  id,
  assetId: 'a',
  sourceInSec: inSec,
  sourceOutSec: outSec,
});

describe('clipDuration', () => {
  it('is the trimmed length, not the source length', () => {
    expect(clipDuration(clip(2, 7))).toBe(5);
  });

  it('never goes negative', () => {
    expect(clipDuration(clip(8, 3))).toBe(0);
  });
});

describe('clipStarts', () => {
  it('accumulates durations in order', () => {
    expect(clipStarts([clip(0, 4), clip(1, 3), clip(0, 2)])).toEqual([0, 4, 6]);
  });

  it('is empty for an empty timeline', () => {
    expect(clipStarts([])).toEqual([]);
  });
});

describe('clipIndexAtTime', () => {
  const clips = [clip(0, 4), clip(0, 3), clip(0, 2)]; // 0-4, 4-7, 7-9

  it('finds the clip containing the time', () => {
    expect(clipIndexAtTime(clips, 0)).toBe(0);
    expect(clipIndexAtTime(clips, 3.9)).toBe(0);
    expect(clipIndexAtTime(clips, 4)).toBe(1);
    expect(clipIndexAtTime(clips, 7.5)).toBe(2);
  });

  it('clamps past the end to the last clip', () => {
    expect(clipIndexAtTime(clips, 999)).toBe(2);
  });

  it('returns 0 for an empty timeline', () => {
    expect(clipIndexAtTime([], 1)).toBe(0);
  });
});

describe('projectDuration', () => {
  it('sums trimmed lengths', () => {
    expect(projectDuration([clip(0, 4), clip(2, 5)])).toBe(7);
  });

  it('is zero when empty', () => {
    expect(projectDuration([])).toBe(0);
  });
});

describe('clamp', () => {
  it('bounds on both sides', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(5, 0, 10)).toBe(5);
  });
});

describe('text overlays', () => {
  const overlay: TextOverlay = {
    id: 't1',
    text: 'Hello',
    startTime: 2,
    endTime: 5,
    x: 0.5,
    y: 0.5,
    sizePct: 0.07,
    color: '#ffffff',
    weight: 'bold',
    align: 'center',
    background: false,
  };

  it('is active inside its window, not on the end frame', () => {
    expect(overlayIsActive(overlay, 1.9)).toBe(false);
    expect(overlayIsActive(overlay, 2)).toBe(true);
    expect(overlayIsActive(overlay, 4.99)).toBe(true);
    expect(overlayIsActive(overlay, 5)).toBe(false);
  });

  it('reports its length', () => {
    expect(overlayDuration(overlay)).toBe(3);
  });

  it('offers nine positions that stay inside the frame', () => {
    expect(TEXT_POSITIONS).toHaveLength(9);
    for (const position of TEXT_POSITIONS) {
      expect(position.x).toBeGreaterThan(0);
      expect(position.x).toBeLessThan(1);
      expect(position.y).toBeGreaterThan(0);
      expect(position.y).toBeLessThan(1);
    }
  });
});

describe('musicLevelAt', () => {
  const track = {
    id: 'm1',
    assetId: 'a1',
    startTime: 2,
    volume: 0.5,
    fadeOutSec: 2,
  };

  it('is silent before the music starts', () => {
    expect(musicLevelAt(track, 1, 10)).toBe(0);
  });

  it('plays at the set volume in the middle', () => {
    expect(musicLevelAt(track, 5, 10)).toBeCloseTo(0.5);
  });

  it('fades to nothing across the last seconds', () => {
    expect(musicLevelAt(track, 8, 10)).toBeCloseTo(0.5);
    expect(musicLevelAt(track, 9, 10)).toBeCloseTo(0.25);
    expect(musicLevelAt(track, 10, 10)).toBeCloseTo(0);
  });

  it('ignores the fade when it is switched off', () => {
    expect(musicLevelAt({ ...track, fadeOutSec: 0 }, 9.5, 10)).toBeCloseTo(0.5);
  });
});

describe('looks and clip volume', () => {
  it('defaults a clip to full volume and no look', () => {
    expect(clipVolume({ id: 'c', assetId: 'a', sourceInSec: 0, sourceOutSec: 1 })).toBe(1);
    expect(lookFor(undefined).id).toBe('none');
  });

  it('falls back to no look for an unknown id', () => {
    // @ts-expect-error deliberately invalid, as an old project might hold
    expect(lookFor('sepia').id).toBe('none');
  });

  it('gives every look a label and a css approximation', () => {
    for (const look of ['warm', 'cool', 'mono', 'vivid', 'fade'] as const) {
      const found = lookFor(look);
      expect(found.label.length).toBeGreaterThan(0);
      expect(found.css.length).toBeGreaterThan(0);
      expect(found.ffmpeg).toBeTruthy();
    }
  });
});

describe('transitions and the timeline', () => {
  const a = clip(0, 5, 'c1');
  const b = clip(0, 5, 'c2');
  const t = [{ afterClipId: 'c1', type: 'fade' as const, durationSec: 1 }];

  it('starts the next clip early by the overlap', () => {
    expect(clipStarts([a, b])).toEqual([0, 5]);
    expect(clipStarts([a, b], t)).toEqual([0, 4]);
  });

  it('shortens the project by the overlap', () => {
    expect(projectDuration([a, b])).toBe(10);
    expect(projectDuration([a, b], t)).toBe(9);
  });

  it('finds the right clip inside the overlap', () => {
    // the overlap runs 4..5 and belongs to the first clip until it ends
    expect(clipIndexAtTime([a, b], 4.2, t)).toBe(0);
    expect(clipIndexAtTime([a, b], 5.1, t)).toBe(1);
  });

  it('never overlaps more than half of the shorter clip', () => {
    const short = clip(0, 1.2, 'c2');
    const greedy = [{ afterClipId: 'c1', type: 'fade' as const, durationSec: 5 }];
    expect(projectDuration([a, short], greedy)).toBeCloseTo(5 + 1.2 - 0.6, 5);
  });

  it('reports the largest transition a boundary can hold', () => {
    expect(maxTransitionFor([a, b], 0, [{ afterClipId: 'c1', type: 'fade', durationSec: 2 }])).toBe(2);
    expect(maxTransitionFor([a, b], 0, [{ afterClipId: 'c1', type: 'fade', durationSec: 9 }])).toBe(2);
    expect(maxTransitionFor([a], 0, t)).toBe(0);
  });
});
