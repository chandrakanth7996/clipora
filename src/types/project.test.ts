import { describe, expect, it } from 'vitest';
import {
  clamp,
  clipDuration,
  clipIndexAtTime,
  clipStarts,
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
