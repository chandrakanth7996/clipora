import type {
  AspectRatio,
  Clip,
  ExportQuality,
  ExportResolution,
  MediaAsset,
  MusicTrack,
  TextOverlay,
  Transition,
} from '@/types/project';
import {
  EXPORT_QUALITY,
  clipDuration,
  clipVolume,
  lookFor,
  projectDuration,
  transitionAfter,
} from '@/types/project';

export interface ExportInput {
  /** File name inside the FFmpeg virtual filesystem. */
  name: string;
  asset: MediaAsset;
}

export interface ExportOverlayInput {
  /** File name inside the FFmpeg virtual filesystem. */
  name: string;
  overlay: TextOverlay;
}

export interface ExportMusicInput {
  name: string;
  asset: MediaAsset;
}

export interface ExportPlan {
  args: string[];
  inputs: ExportInput[];
  overlayInputs: ExportOverlayInput[];
  musicInput: ExportMusicInput | null;
  outputName: string;
  width: number;
  height: number;
  durationSec: number;
}

const BASE_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '16:9': { width: 1920, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
  '1:1': { width: 1080, height: 1080 },
};

const TARGET_FPS = 30;

function toEven(value: number): number {
  const rounded = Math.round(value);
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

/**
 * Output size for the chosen shape, following the highest-resolution source
 * but never going past 1080 on the short side.
 */
export function outputDimensions(
  ratio: AspectRatio,
  assets: MediaAsset[],
  resolution: ExportResolution = 'auto',
): { width: number; height: number } {
  const base = BASE_DIMENSIONS[ratio];
  const ceiling = resolution === 'auto' ? 1080 : Number(resolution);
  const baseShortSide = Math.min(base.width, base.height);

  const sourceShortSides = assets
    .map((asset) => Math.min(asset.width, asset.height))
    .filter((value) => value > 0);

  // Follow the best source in the project — a 720p clip next to a 360p clip
  // should not drag the export down to 360p — but never above the source and
  // never above the chosen ceiling.
  const largest =
    sourceShortSides.length > 0 ? Math.max(...sourceShortSides) : baseShortSide;
  const allowed = Math.min(baseShortSide, ceiling);
  const scale = Math.min(largest, allowed) / baseShortSide;

  return {
    width: toEven(base.width * scale),
    height: toEven(base.height * scale),
  };
}

function extensionFor(asset: MediaAsset): string {
  const dot = asset.name.lastIndexOf('.');
  const extension = dot === -1 ? '' : asset.name.slice(dot + 1).toLowerCase();
  return /^[a-z0-9]{2,4}$/.test(extension) ? extension : 'mp4';
}

function seconds(value: number): string {
  return value.toFixed(3);
}

/**
 * Builds the FFmpeg command that turns the clip list into one MP4.
 *
 * Every clip becomes its own input (the same file may appear twice), each is
 * trimmed and letterboxed into the output shape, then the whole set is joined
 * with the concat filter. Clips without audio get a matching silence track so
 * the join never fails on mismatched streams.
 */
export interface PlanOptions {
  outputName?: string;
  /**
   * Audio presence read from the actual file by probing it. The browser's own
   * detection is unreliable, and a filter graph that asks for a missing audio
   * stream fails the whole export.
   */
  audioById?: Map<string, boolean>;
  /** Drawn by the browser and composited over the finished sequence. */
  overlays?: TextOverlay[];
  /** Background music, mixed under the clip audio. */
  music?: MusicTrack | null;
  /** Boundaries that overlap instead of cutting. */
  transitions?: Transition[];
  /** Caps the output height. 'auto' follows the sources, up to 1080. */
  resolution?: ExportResolution;
  /** libx264 constant rate factor. */
  quality?: ExportQuality;
}

export function buildExportPlan(
  clips: Clip[],
  assets: MediaAsset[],
  ratio: AspectRatio,
  options: PlanOptions = {},
): ExportPlan {
  const outputName = options.outputName ?? 'clipora-export.mp4';
  const audioById = options.audioById;
  const overlays = (options.overlays ?? []).filter(
    (overlay) => overlay.endTime > overlay.startTime,
  );
  const music = options.music ?? null;
  const transitions = options.transitions ?? [];
  if (clips.length === 0) {
    throw new Error('There is nothing on the timeline to export.');
  }

  const assetById = new Map(assets.map((asset) => [asset.id, asset]));
  const used = clips
    .map((clip) => assetById.get(clip.assetId))
    .filter((asset): asset is MediaAsset => Boolean(asset));

  if (used.length !== clips.length) {
    throw new Error('A clip points at media that is no longer loaded.');
  }

  const { width, height } = outputDimensions(ratio, used, options.resolution ?? 'auto');
  const crf = String(EXPORT_QUALITY[options.quality ?? 'balanced'].crf);

  const names = new Map<string, string>();
  const inputs: ExportInput[] = [];
  const args: string[] = [];

  for (const clip of clips) {
    const asset = assetById.get(clip.assetId);
    if (!asset) continue;

    if (!names.has(asset.id)) {
      const name = `src${names.size}.${extensionFor(asset)}`;
      names.set(asset.id, name);
      inputs.push({ name, asset });
    }
    args.push('-i', names.get(asset.id) as string);
  }

  const filters: string[] = [];

  clips.forEach((clip, index) => {
    const asset = assetById.get(clip.assetId);
    const start = seconds(clip.sourceInSec);
    const end = seconds(clip.sourceOutSec);
    const length = seconds(clipDuration(clip));

    const look = lookFor(clip.look);
    filters.push(
      `[${index}:v]trim=start=${start}:end=${end},setpts=PTS-STARTPTS,` +
        (look.ffmpeg ? `${look.ffmpeg},` : '') +
        `scale=${width}:${height}:force_original_aspect_ratio=decrease,` +
        `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,` +
        `setsar=1,fps=${TARGET_FPS}[v${index}]`,
    );

    const hasAudio = audioById
      ? (audioById.get(clip.assetId) ?? false)
      : Boolean(asset?.hasAudio);

    if (hasAudio) {
      const volume = clipVolume(clip);
      filters.push(
        `[${index}:a]atrim=start=${start}:end=${end},asetpts=PTS-STARTPTS,` +
          (volume !== 1 ? `volume=${volume.toFixed(2)},` : '') +
          `aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[a${index}]`,
      );
    } else {
      filters.push(
        `anullsrc=channel_layout=stereo:sample_rate=48000,` +
          `atrim=start=0:end=${length},asetpts=PTS-STARTPTS[a${index}]`,
      );
    }
  });

  const overlayInputs: ExportOverlayInput[] = overlays.map((overlay, index) => ({
    name: `text${index}.png`,
    overlay,
  }));
  for (const input of overlayInputs) args.push('-i', input.name);

  const musicAsset = music
    ? assets.find((item) => item.id === music.assetId)
    : undefined;
  const musicInput: ExportMusicInput | null =
    music && musicAsset
      ? { name: `music.${extensionFor(musicAsset)}`, asset: musicAsset }
      : null;

  // Loop the music so a 30-second track covers a two-minute project.
  if (musicInput) args.push('-stream_loop', '-1', '-i', musicInput.name);

  // Join the clips. A boundary with a transition uses xfade/acrossfade, which
  // overlaps the two clips and shortens the result; a boundary without one is a
  // hard cut, joined pairwise with concat. Doing it pairwise lets transitions
  // and cuts coexist in the same timeline.
  const overlaps = clips.map((clip, index) =>
    index === clips.length - 1
      ? 0
      : Math.min(
          transitionAfter(transitions, clip.id),
          clipDuration(clip) / 2,
          clipDuration(clips[index + 1]) / 2,
        ),
  );

  let videoLabel = 'v0';
  let audioLabel = 'a0';
  let accumulated = clipDuration(clips[0]);

  for (let index = 1; index < clips.length; index += 1) {
    const overlap = overlaps[index - 1];
    const videoOut = `jv${index}`;
    const audioOut = `ja${index}`;

    if (overlap > 0) {
      const type =
        transitions.find((item) => item.afterClipId === clips[index - 1].id)?.type ?? 'fade';
      const offset = Math.max(0, accumulated - overlap);
      filters.push(
        `[${videoLabel}][v${index}]xfade=transition=${type}:duration=${overlap.toFixed(3)}:offset=${offset.toFixed(3)}[${videoOut}]`,
      );
      filters.push(
        `[${audioLabel}][a${index}]acrossfade=d=${overlap.toFixed(3)}:c1=tri:c2=tri[${audioOut}]`,
      );
      accumulated = accumulated + clipDuration(clips[index]) - overlap;
    } else {
      filters.push(`[${videoLabel}][v${index}]concat=n=2:v=1:a=0[${videoOut}]`);
      filters.push(`[${audioLabel}][a${index}]concat=n=2:v=0:a=1[${audioOut}]`);
      accumulated += clipDuration(clips[index]);
    }

    videoLabel = videoOut;
    audioLabel = audioOut;
  }

  // Each overlay is a full-frame transparent PNG drawn by the same canvas code
  // the preview uses, so the export cannot disagree with what was on screen.
  let previous = videoLabel;
  overlays.forEach((overlay, index) => {
    const inputIndex = clips.length + index;
    const label = `txt${index}`;
    const start = overlay.startTime.toFixed(3);
    const end = overlay.endTime.toFixed(3);
    filters.push(
      `[${previous}][${inputIndex}:v]overlay=0:0:enable='between(t,${start},${end})'[${label}]`,
    );
    previous = label;
  });

  let audioMap = `[${audioLabel}]`;

  if (music && musicInput) {
    const total = projectDuration(clips);
    const musicIndex = clips.length + overlays.length;
    const chain = [
      `volume=${music.volume.toFixed(2)}`,
      `atrim=0:${total.toFixed(3)}`,
      'asetpts=PTS-STARTPTS',
    ];
    if (music.startTime > 0) {
      const delayMs = Math.round(music.startTime * 1000);
      chain.push(`adelay=${delayMs}|${delayMs}:all=1`);
    }
    if (music.fadeOutSec > 0) {
      const fadeStart = Math.max(0, total - music.fadeOutSec);
      chain.push(`afade=t=out:st=${fadeStart.toFixed(3)}:d=${music.fadeOutSec.toFixed(3)}`);
    }
    filters.push(`[${musicIndex}:a]${chain.join(',')}[mus]`);
    // normalize=0 keeps the clip audio at full level instead of halving both.
    filters.push(
      `[${audioLabel}][mus]amix=inputs=2:duration=first:normalize=0[aout]`,
    );
    audioMap = '[aout]';
  }

  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    `[${previous}]`,
    '-map',
    audioMap,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    crf,
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    '-y',
    outputName,
  );

  return {
    args,
    inputs,
    overlayInputs,
    musicInput,
    outputName,
    width,
    height,
    durationSec: projectDuration(clips),
  };
}
