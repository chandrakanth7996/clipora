import type { Clip, MediaAsset } from '@/types/project';
import { projectDuration } from '@/types/project';

/** Above this we refuse to start: the wasm heap is about 2 GB. */
export const HARD_LOAD_BYTES = 800 * 1024 * 1024;

/** Above this we warn: it will work, but slowly, and may still fail. */
export const WARN_LOAD_BYTES = 350 * 1024 * 1024;

/** Past this the encode is likely to take longer than the user expects. */
export const WARN_DURATION_SEC = 300;

export type LoadLevel = 'ok' | 'warn' | 'block';

export interface ExportLoad {
  level: LoadLevel;
  inputBytes: number;
  durationSec: number;
  message: string | null;
}

function megabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/**
 * A pre-flight estimate, so the user hears about a problem before waiting
 * three minutes for the encoder to die.
 */
export function estimateExportLoad(clips: Clip[], assets: MediaAsset[]): ExportLoad {
  const unique = new Map<string, MediaAsset>();
  for (const clip of clips) {
    const asset = assets.find((item) => item.id === clip.assetId);
    if (asset) unique.set(asset.id, asset);
  }

  const inputBytes = [...unique.values()].reduce(
    (total, asset) => total + asset.sizeBytes,
    0,
  );
  const durationSec = projectDuration(clips);

  if (inputBytes > HARD_LOAD_BYTES) {
    return {
      level: 'block',
      inputBytes,
      durationSec,
      message: `These files total ${megabytes(
        inputBytes,
      )}, which is past what this browser can encode in one go. Remove a clip, or split the project into two exports.`,
    };
  }

  if (inputBytes > WARN_LOAD_BYTES) {
    return {
      level: 'warn',
      inputBytes,
      durationSec,
      message: `These files total ${megabytes(
        inputBytes,
      )}. The encode will be slow and may run out of memory — keep the tab open and avoid other heavy work.`,
    };
  }

  if (durationSec > WARN_DURATION_SEC) {
    return {
      level: 'warn',
      inputBytes,
      durationSec,
      message: `This project runs ${Math.round(
        durationSec / 60,
      )} minutes. Encoding happens at roughly real time or slower in the browser, so expect a long wait.`,
    };
  }

  return { level: 'ok', inputBytes, durationSec, message: null };
}
