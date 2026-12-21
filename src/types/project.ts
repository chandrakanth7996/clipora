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
  /** 0..2, defaults to 1. Applied to this clip's own audio. */
  volume?: number;
  /** Colour look, defaults to 'none'. */
  look?: LookId;
}

export type LookId = 'none' | 'warm' | 'cool' | 'mono' | 'vivid' | 'fade';

export type TransitionType = 'fade' | 'wipeleft' | 'slideleft';

export interface Transition {
  /** The clip this transition sits after. It joins that clip to the next one. */
  afterClipId: string;
  type: TransitionType;
  durationSec: number;
}

export const TRANSITIONS: ReadonlyArray<{ id: TransitionType; label: string }> = [
  { id: 'fade', label: 'Fade' },
  { id: 'wipeleft', label: 'Wipe' },
  { id: 'slideleft', label: 'Slide' },
];

export const DEFAULT_TRANSITION_SEC = 0.6;
export const MIN_TRANSITION_SEC = 0.2;
export const MAX_TRANSITION_SEC = 2;

/**
 * A transition may never eat more than half of either neighbouring clip,
 * otherwise the overlap would swallow a clip entirely.
 */
export function maxTransitionFor(
  clips: Clip[],
  index: number,
  transitions: Transition[],
): number {
  const current = clips[index];
  const next = clips[index + 1];
  if (!current || !next) return 0;
  const limit = Math.min(clipDuration(current), clipDuration(next)) / 2;
  const configured = transitions.find((item) => item.afterClipId === current.id);
  const wanted = configured?.durationSec ?? 0;
  return Math.max(0, Math.min(wanted, limit, MAX_TRANSITION_SEC));
}

export function transitionAfter(
  transitions: Transition[],
  clipId: string,
): number {
  return transitions.find((item) => item.afterClipId === clipId)?.durationSec ?? 0;
}

export interface Look {
  id: LookId;
  label: string;
  /** Approximate CSS preview. */
  css: string;
  /** The FFmpeg filter chain used on export. */
  ffmpeg: string | null;
}

/**
 * The preview uses CSS filters and the export uses FFmpeg's eq/colorbalance.
 * They are close but not identical — a CSS filter cannot express exactly what
 * eq does. Everything geometric (trim, scale, pad, text) stays exact; colour is
 * the one place we accept an approximation, and the UI says so.
 */
export const LOOKS: readonly Look[] = [
  { id: 'none', label: 'None', css: 'none', ffmpeg: null },
  {
    id: 'warm',
    label: 'Warm',
    css: 'saturate(1.15) sepia(0.18) contrast(1.05)',
    ffmpeg: 'eq=saturation=1.15:contrast=1.05,colorbalance=rs=0.08:bs=-0.06',
  },
  {
    id: 'cool',
    label: 'Cool',
    css: 'saturate(1.05) hue-rotate(-8deg) brightness(1.03)',
    ffmpeg: 'eq=saturation=1.05:brightness=0.03,colorbalance=rs=-0.06:bs=0.08',
  },
  {
    id: 'mono',
    label: 'Mono',
    css: 'grayscale(1) contrast(1.08)',
    ffmpeg: 'hue=s=0,eq=contrast=1.08',
  },
  {
    id: 'vivid',
    label: 'Vivid',
    css: 'saturate(1.45) contrast(1.12)',
    ffmpeg: 'eq=saturation=1.45:contrast=1.12',
  },
  {
    id: 'fade',
    label: 'Fade',
    css: 'saturate(0.8) contrast(0.88) brightness(1.06)',
    ffmpeg: 'eq=saturation=0.8:contrast=0.88:brightness=0.06',
  },
];

export function lookFor(id: LookId | undefined): Look {
  return LOOKS.find((look) => look.id === id) ?? LOOKS[0];
}

export type ExportResolution = 'auto' | '1080' | '720' | '480';
export type ExportQuality = 'high' | 'balanced' | 'small';

export const EXPORT_QUALITY: Record<ExportQuality, { label: string; crf: number; hint: string }> = {
  high: { label: 'High', crf: 18, hint: 'Largest file, best quality' },
  balanced: { label: 'Balanced', crf: 23, hint: 'The usual default' },
  small: { label: 'Small', crf: 28, hint: 'Smallest file, visible softness' },
};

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

export function clipVolume(clip: Clip): number {
  return clip.volume ?? 1;
}

export function clipDuration(clip: Clip): number {
  return Math.max(0, clip.sourceOutSec - clip.sourceInSec);
}

/** Timeline start is derived, never stored. */
export function clipTimelineStart(clips: Clip[], index: number): number {
  return clips.slice(0, index).reduce((sum, c) => sum + clipDuration(c), 0);
}

export function projectDuration(
  clips: Clip[],
  transitions: Transition[] = [],
): number {
  if (clips.length === 0) return 0;
  const starts = clipStarts(clips, transitions);
  const last = clips.length - 1;
  return starts[last] + clipDuration(clips[last]);
}

/** Shortest clip we allow, so a trim can never collapse a clip to nothing. */
export const MIN_CLIP_DURATION = 0.1;

/**
 * Timeline start of every clip, in order. Derived, never stored.
 *
 * A transition makes the next clip start early: the two overlap for its
 * duration, which is why the project gets shorter when one is added.
 */
export function clipStarts(
  clips: Clip[],
  transitions: Transition[] = [],
): number[] {
  const starts: number[] = [];
  let elapsed = 0;

  clips.forEach((clip, index) => {
    starts.push(elapsed);
    elapsed += clipDuration(clip);
    if (index < clips.length - 1) {
      elapsed -= Math.min(
        transitionAfter(transitions, clip.id),
        clipDuration(clip) / 2,
        clipDuration(clips[index + 1]) / 2,
      );
    }
  });

  return starts;
}

/** Which clip is under a given timeline time. */
export function clipIndexAtTime(
  clips: Clip[],
  time: number,
  transitions: Transition[] = [],
): number {
  const starts = clipStarts(clips, transitions);
  for (let index = 0; index < clips.length; index += 1) {
    if (time < starts[index] + clipDuration(clips[index])) return index;
  }
  return Math.max(0, clips.length - 1);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
