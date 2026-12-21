import type { MediaAsset } from '@/types/project';
import { validateAudioFile } from './validate';

const TIMEOUT_MS = 20_000;

function readDuration(url: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';
    audio.src = url;

    let settled = false;

    const cleanup = () => {
      window.clearTimeout(timer);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('error', onError);
      audio.removeAttribute('src');
      audio.load();
    };

    // The value is captured before cleanup: load() resets duration to NaN.
    const finish = (duration: number | null, error?: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve(duration ?? 0);
    };

    const onLoaded = () => {
      const value = Number.isFinite(audio.duration) ? audio.duration : 0;
      finish(value);
    };
    const onError = () => finish(null, new Error('This file could not be read as audio.'));

    const timer = window.setTimeout(
      () => finish(null, new Error('Timed out reading the audio file.')),
      TIMEOUT_MS,
    );

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('error', onError);
  });
}

/** Reads a local audio file for the music track. Nothing is uploaded. */
export async function ingestAudioFile(file: File): Promise<MediaAsset> {
  const check = validateAudioFile(file);
  if (!check.ok) throw new Error(check.error);

  const objectUrl = URL.createObjectURL(file);

  try {
    const durationSec = await readDuration(objectUrl);
    if (durationSec <= 0) {
      throw new Error('This audio file has no playable length.');
    }

    return {
      id: crypto.randomUUID(),
      name: file.name,
      mimeType: file.type || 'audio/mpeg',
      sizeBytes: file.size,
      durationSec,
      width: 0,
      height: 0,
      hasAudio: true,
      source: file,
      objectUrl,
      posterUrl: '',
      kind: 'audio',
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error instanceof Error ? error : new Error(`Could not import ${file.name}.`);
  }
}
