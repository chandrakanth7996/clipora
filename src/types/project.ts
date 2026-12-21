/**
 * Domain model for a Clipora project.
 *
 * Two rules from docs/PRD.md section 10 that must never be broken:
 * 1. An asset (original file) and a clip (a range of that file) are separate.
 * 2. Source time and timeline time are separate. A clip stores only source
 *    time; its position on the timeline is derived from array order.
 */

export type AspectRatio = '16:9' | '9:16' | '1:1';

export interface MediaAsset {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  hasAudio: boolean;
  /** Blob held locally. Never transmitted to a server. */
  source: Blob;
  /** Object URL used for playback. Revoked when the asset is removed. */
  objectUrl: string;
  /** Data URL of a frame captured at import, used as the card thumbnail. */
  posterUrl: string;
}

export interface Clip {
  id: string;
  assetId: string;
  /** Trim start, in source time. */
  sourceInSec: number;
  /** Trim end, in source time. */
  sourceOutSec: number;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  createdAt: string;
  updatedAt: string;
}

export const ASPECT_RATIOS: ReadonlyArray<{
  value: AspectRatio;
  label: string;
  /** width / height, used to size the preview frame exactly. */
  ratio: number;
  hint: string;
}> = [
  { value: '16:9', label: '16:9', ratio: 16 / 9, hint: 'YouTube, desktop' },
  { value: '9:16', label: '9:16', ratio: 9 / 16, hint: 'Reels, Shorts' },
  { value: '1:1', label: '1:1', ratio: 1, hint: 'Square posts' },
];

export function clipDuration(clip: Clip): number {
  return Math.max(0, clip.sourceOutSec - clip.sourceInSec);
}

/** Timeline start is derived, never stored. */
export function clipTimelineStart(clips: Clip[], index: number): number {
  return clips.slice(0, index).reduce((sum, c) => sum + clipDuration(c), 0);
}

export function projectDuration(clips: Clip[]): number {
  return clips.reduce((sum, c) => sum + clipDuration(c), 0);
}

/** Shortest clip we allow, so a trim can never collapse a clip to nothing. */
export const MIN_CLIP_DURATION = 0.1;

/** Timeline start of every clip, in order. Derived, never stored. */
export function clipStarts(clips: Clip[]): number[] {
  const starts: number[] = [];
  let elapsed = 0;
  for (const clip of clips) {
    starts.push(elapsed);
    elapsed += clipDuration(clip);
  }
  return starts;
}

/** Which clip is under a given timeline time. */
export function clipIndexAtTime(clips: Clip[], time: number): number {
  let elapsed = 0;
  for (let index = 0; index < clips.length; index += 1) {
    const duration = clipDuration(clips[index]);
    if (time < elapsed + duration) return index;
    elapsed += duration;
  }
  return Math.max(0, clips.length - 1);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
