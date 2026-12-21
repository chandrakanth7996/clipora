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
  /** Absent means video, so older projects keep loading. */
  kind?: 'video' | 'audio';
}

export interface MusicTrack {
  id: string;
  /** Points at an audio asset. */
  assetId: string;
  /** Timeline seconds where the music starts. */
  startTime: number;
  /** 0..1 */
  volume: number;
  /** Seconds of fade out at the end of the project. Zero disables it. */
  fadeOutSec: number;
}

export interface Clip {
  id: string;
  assetId: string;
  /** Trim start, in source time. */
  sourceInSec: number;
  /** Trim end, in source time. */
  sourceOutSec: number;
}

export type TextAlign = 'left' | 'center' | 'right';
export type TextWeight = 'normal' | 'bold';

export interface TextOverlay {
  id: string;
  text: string;
  /** Timeline seconds, not source seconds. */
  startTime: number;
  endTime: number;
  /** Anchor point, 0..1 across the output frame. */
  x: number;
  y: number;
  /** Font size as a fraction of the output height, so it scales with the frame. */
  sizePct: number;
  color: string;
  weight: TextWeight;
  align: TextAlign;
  /** A translucent plate behind the text, for footage that fights the type. */
  background: boolean;
}

export const TEXT_POSITIONS: ReadonlyArray<{
  id: string;
  label: string;
  x: number;
  y: number;
  align: TextAlign;
}> = [
  { id: 'tl', label: 'Top left', x: 0.08, y: 0.12, align: 'left' },
  { id: 'tc', label: 'Top', x: 0.5, y: 0.12, align: 'center' },
  { id: 'tr', label: 'Top right', x: 0.92, y: 0.12, align: 'right' },
  { id: 'ml', label: 'Left', x: 0.08, y: 0.5, align: 'left' },
  { id: 'mc', label: 'Centre', x: 0.5, y: 0.5, align: 'center' },
  { id: 'mr', label: 'Right', x: 0.92, y: 0.5, align: 'right' },
  { id: 'bl', label: 'Bottom left', x: 0.08, y: 0.86, align: 'left' },
  { id: 'bc', label: 'Bottom', x: 0.5, y: 0.86, align: 'center' },
  { id: 'br', label: 'Bottom right', x: 0.92, y: 0.86, align: 'right' },
];

export const TEXT_COLORS = ['#ffffff', '#000000', '#6d5efc', '#fbbf24', '#34d399'] as const;

export const DEFAULT_MUSIC_VOLUME = 0.35;

export function musicLevelAt(track: MusicTrack, time: number, total: number): number {
  if (time < track.startTime) return 0;
  if (track.fadeOutSec <= 0) return track.volume;
  const fadeStart = Math.max(track.startTime, total - track.fadeOutSec);
  if (time <= fadeStart) return track.volume;
  const progress = Math.min(1, (time - fadeStart) / track.fadeOutSec);
  return track.volume * (1 - progress);
}

export function overlayIsActive(overlay: TextOverlay, time: number): boolean {
  return time >= overlay.startTime && time < overlay.endTime;
}

export function overlayDuration(overlay: TextOverlay): number {
  return Math.max(0, overlay.endTime - overlay.startTime);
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
