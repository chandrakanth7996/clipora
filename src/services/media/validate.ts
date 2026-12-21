/** What we accept, and how big a file can get before we warn. */

export const ACCEPTED_MIME_TYPES: readonly string[] = [
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'video/x-m4v',
];

export const ACCEPTED_EXTENSIONS: readonly string[] = [
  '.mp4',
  '.m4v',
  '.mov',
  '.webm',
];

/** Passed straight to the file input's accept attribute. */
export const ACCEPT_ATTRIBUTE =
  'video/mp4,video/quicktime,video/webm,.mp4,.m4v,.mov,.webm';

export const ACCEPTED_AUDIO_MIME_TYPES: readonly string[] = [
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
  'audio/flac',
];

export const ACCEPTED_AUDIO_EXTENSIONS: readonly string[] = [
  '.mp3',
  '.m4a',
  '.aac',
  '.wav',
  '.ogg',
  '.oga',
  '.flac',
  '.opus',
];

export const ACCEPT_AUDIO_ATTRIBUTE =
  'audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/flac,.mp3,.m4a,.aac,.wav,.ogg,.flac,.opus';

/** Above this the tab may run out of memory. Warned, not blocked. */
export const SOFT_MAX_BYTES = 300 * 1024 * 1024;

/** Above this we refuse. The wasm heap is about 2 GB. */
export const HARD_MAX_BYTES = 1024 * 1024 * 1024;

export const SIZE_LIMIT_LABEL = '300 MB';

export type ValidationResult =
  | { ok: true; warning?: string }
  | { ok: false; error: string };

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot).toLowerCase();
}

export function validateAudioFile(file: File): ValidationResult {
  const extension = extensionOf(file.name);
  const typeKnown = ACCEPTED_AUDIO_MIME_TYPES.includes(file.type);
  const extensionKnown = ACCEPTED_AUDIO_EXTENSIONS.includes(extension);

  if (!typeKnown && !(file.type === '' && extensionKnown)) {
    return {
      ok: false,
      error: `${file.name} is not a supported audio file. Use MP3, M4A, WAV, OGG or FLAC.`,
    };
  }

  if (file.size === 0) {
    return { ok: false, error: `${file.name} is empty.` };
  }

  if (file.size > SOFT_MAX_BYTES) {
    return {
      ok: true,
      warning: `${file.name} is over ${SIZE_LIMIT_LABEL}.`,
    };
  }

  return { ok: true };
}

export function validateFile(file: File): ValidationResult {
  const extension = extensionOf(file.name);
  const typeKnown = ACCEPTED_MIME_TYPES.includes(file.type);
  const extensionKnown = ACCEPTED_EXTENSIONS.includes(extension);

  // Some systems report an empty MIME type; fall back to the extension.
  const accepted = typeKnown || (file.type === '' && extensionKnown);

  if (!accepted) {
    return {
      ok: false,
      error: `${file.name} is not a supported video. Use MP4, MOV or WebM.`,
    };
  }

  if (file.size === 0) {
    return { ok: false, error: `${file.name} is empty.` };
  }

  if (file.size > HARD_MAX_BYTES) {
    return {
      ok: false,
      error: `${file.name} is too large to edit in a browser. Keep files under 1 GB.`,
    };
  }

  if (file.size > SOFT_MAX_BYTES) {
    return {
      ok: true,
      warning: `${file.name} is over ${SIZE_LIMIT_LABEL}. Importing may be slow or run out of memory.`,
    };
  }

  return { ok: true };
}
