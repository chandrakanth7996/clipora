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

function capturePoster(
  video: HTMLVideoElement,
  durationSec: number,
): Promise<string> {
  return new Promise((resolve) => {
    const at = durationSec > 1.2 ? Math.min(1, durationSec / 2) : 0;

    const draw = () => {
      try {
        const ratio = video.videoHeight / video.videoWidth || 9 / 16;
        const canvas = document.createElement('canvas');
        canvas.width = POSTER_WIDTH;
        canvas.height = Math.max(1, Math.round(POSTER_WIDTH * ratio));
        const context = canvas.getContext('2d');
        if (!context) {
          resolve('');
          return;
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        // A cross-origin or unseekable file simply gets no thumbnail.
        resolve('');
      }
    };

    if (at === 0) {
      draw();
      return;
    }

    void seekTo(video, at).then(draw);
  });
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
