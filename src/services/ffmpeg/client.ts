import { FFmpeg } from '@ffmpeg/ffmpeg';

const BASE = import.meta.env.BASE_URL;

let instance: FFmpeg | null = null;
let loading: Promise<FFmpeg> | null = null;

/**
 * Loads FFmpeg once per session. The core and worker are served from our own
 * origin (copied out of node_modules by scripts/copy-ffmpeg-core.mjs), so no
 * third-party CDN is contacted and nothing leaves the device.
 */
export function getFFmpeg(): Promise<FFmpeg> {
  if (instance) return Promise.resolve(instance);
  if (loading) return loading;

  loading = (async () => {
    const ffmpeg = new FFmpeg();
    await ffmpeg.load({
      coreURL: `${BASE}ffmpeg/core/ffmpeg-core.js`,
      wasmURL: `${BASE}ffmpeg/core/ffmpeg-core.wasm`,
      classWorkerURL: `${BASE}ffmpeg/ffmpeg/worker.js`,
    });
    instance = ffmpeg;
    return ffmpeg;
  })();

  return loading;
}

/** Kills the worker and frees its memory. The next export reloads it. */
export function terminateFFmpeg(): void {
  instance?.terminate();
  instance = null;
  loading = null;
}
