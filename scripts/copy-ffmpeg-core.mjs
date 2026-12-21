/**
 * Copies the FFmpeg worker and wasm core into public/ so the browser loads
 * them from our own origin. Run automatically on install and before a build.
 *
 * The files are ~31 MB and are not committed; they come from node_modules.
 */
import { cp, mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(root, '..');
const nodeModules = join(projectRoot, 'node_modules');

const jobs = [
  {
    from: join(nodeModules, '@ffmpeg/ffmpeg/dist/esm'),
    to: join(projectRoot, 'public/ffmpeg/ffmpeg'),
    label: '@ffmpeg/ffmpeg worker',
  },
  {
    from: join(nodeModules, '@ffmpeg/core/dist/esm'),
    to: join(projectRoot, 'public/ffmpeg/core'),
    label: '@ffmpeg/core wasm',
  },
];

for (const job of jobs) {
  try {
    await access(job.from, constants.R_OK);
  } catch {
    console.error(
      `[copy-ffmpeg-core] ${job.label} not found at ${job.from}. Run "npm install" first.`,
    );
    process.exit(1);
  }
  await mkdir(job.to, { recursive: true });
  await cp(job.from, job.to, { recursive: true });
  console.log(`[copy-ffmpeg-core] ${job.label} -> ${job.to}`);
}
