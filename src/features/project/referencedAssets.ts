import type { Clip, MediaAsset, MusicTrack } from '@/types/project';

/**
 * The assets something in the project still points at.
 *
 * Anything else is an orphan: a file whose clip was deleted, or audio whose
 * music track was removed. Orphans stay in memory so undo can bring them back,
 * but they are never written to storage again.
 */
export function referencedAssets(
  clips: Clip[],
  music: MusicTrack | null,
  assets: MediaAsset[],
): MediaAsset[] {
  const referenced = new Set<string>(clips.map((clip) => clip.assetId));
  if (music) referenced.add(music.assetId);
  return assets.filter((asset) => referenced.has(asset.id));
}
