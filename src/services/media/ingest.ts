import type { MediaAsset } from '@/types/project';
import { validateFile } from './validate';

const POSTER_WIDTH = 320;
const METADATA_TIMEOUT_MS = 20_000;
const SEEK_TIMEOUT_MS = 4_000;

type MediaElementWithAudioHints = HTMLVideoElement & {
  mozHasAudio?: boolean;
  webkitAudioDecodedByteCount?: number;
  audioTracks?: { length: number };
};

function waitForMetadata(video: HTMLVideoElement): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;

    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('error', onError);
      if (error) reject(error);
      else resolve();
    };

    const onLoaded = () => finish();
    const onError = () =>
      finish(new Error('This file could not be decoded as a video.'));

    const timer = window.setTimeout(
      () =>
        finish(
          new Error(
            'Timed out reading the video. The file may be corrupt or use an unsupported codec.',
          ),
        ),
      METADATA_TIMEOUT_MS,
    );

    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', onError);
  });
}

function seekTo(video: HTMLVideoElement, seconds: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', finish);
      resolve();
    };
    video.addEventListener('seeked', finish);
    window.setTimeout(finish, SEEK_TIMEOUT_MS);
    video.currentTime = seconds;
  });
}

function drawFrame(video: HTMLVideoElement): { url: string; score: number } {
  try {
    const ratio = video.videoHeight / video.videoWidth || 9 / 16;
    const canvas = document.createElement('canvas');
    canvas.width = POSTER_WIDTH;
    canvas.height = Math.max(1, Math.round(POSTER_WIDTH * ratio));
    const context = canvas.getContext('2d');
    if (!context) return { url: '', score: -1 };

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Average luminance, so a fade-in from black does not become the thumbnail.
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    let samples = 0;
    for (let index = 0; index < data.length; index += 4 * 16) {
      sum += 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
      samples += 1;
    }

    return {
      url: canvas.toDataURL('image/jpeg', 0.72),
      score: samples > 0 ? sum / samples : -1,
    };
  } catch {
    return { url: '', score: -1 };
  }
}

/**
 * Samples a few frames and keeps the brightest. Videos that open on a black
 * title card would otherwise get a black thumbnail.
 */
async function capturePoster(
  video: HTMLVideoElement,
  durationSec: number,
): Promise<string> {
  if (durationSec <= 0) return drawFrame(video).url;

  const fractions = durationSec > 3 ? [0.12, 0.38, 0.62] : [0.15, 0.5];
  const limit = Math.max(0.05, durationSec - 0.05);

  let best = { url: '', score: -1 };

  for (const fraction of fractions) {
    const at = Math.min(Math.max(0.05, durationSec * fraction), limit);
    await seekTo(video, at);
    const frame = drawFrame(video);
    if (frame.url && frame.score > best.score) best = frame;
  }

  if (!best.url) best = drawFrame(video);
  return best.url;
}

/** WebM written by MediaRecorder reports Infinity until the element is seeked. */
async function readDuration(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration) && video.duration > 0) return video.duration;

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('timeupdate', finish);
      video.removeEventListener('seeked', finish);
      resolve();
    };
    video.addEventListener('timeupdate', finish);
    video.addEventListener('seeked', finish);
    window.setTimeout(finish, 2_000);
    video.currentTime = Number.MAX_SAFE_INTEGER;
  });

  video.currentTime = 0;
  return Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
}

function detectAudio(video: HTMLVideoElement): boolean {
  const media = video as MediaElementWithAudioHints;
  if (typeof media.mozHasAudio === 'boolean') return media.mozHasAudio;
  if (media.audioTracks) return media.audioTracks.length > 0;
  // Not reliably knowable before playback in every browser.
  return true;
}

/**
 * Read a local video file: duration, dimensions, a poster frame.
 * Nothing is uploaded; the object URL never leaves this browser tab.
 */
export async function ingestVideoFile(file: File): Promise<MediaAsset> {
  const check = validateFile(file);
  if (!check.ok) throw new Error(check.error);

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.playsInline = true;
  video.src = objectUrl;

  try {
    await waitForMetadata(video);

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) {
      throw new Error('This file has no video track.');
    }

    const durationSec = await readDuration(video);
    const posterUrl = await capturePoster(video, durationSec);

    return {
      id: crypto.randomUUID(),
      name: file.name,
      mimeType: file.type || 'video/mp4',
      sizeBytes: file.size,
      durationSec,
      width,
      height,
      hasAudio: detectAudio(video),
      source: file,
      objectUrl,
      posterUrl,
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error instanceof Error
      ? error
      : new Error(`Could not import ${file.name}.`);
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}
