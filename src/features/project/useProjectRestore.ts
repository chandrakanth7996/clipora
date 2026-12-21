import { useCallback, useEffect, useState } from 'react';
import {
  clearProject,
  loadProject,
  type StoredProject,
} from '@/services/storage/projectStore';
import { useEditorStore } from '@/store/editorStore';
import type { MediaAsset } from '@/types/project';

export interface RestoreOffer {
  savedAt: string;
  clipCount: number;
  assetCount: number;
  /** Clips that cannot come back because their media was not stored. */
  lostClips: number;
}

interface RestoreApi {
  offer: RestoreOffer | null;
  restore: () => void;
  discard: () => void;
}

function rebuild(saved: StoredProject): {
  assets: MediaAsset[];
  clipCount: number;
  lostClips: number;
} {
  const assets: MediaAsset[] = [];
  const keptIds = new Set<string>();
  let lostClips = 0;

  for (const stored of saved.assets) {
    if (!stored.blob) continue;
    assets.push({
      id: stored.id,
      name: stored.name,
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      durationSec: stored.durationSec,
      width: stored.width,
      height: stored.height,
      hasAudio: stored.hasAudio,
      posterUrl: stored.posterUrl,
      source: stored.blob,
      objectUrl: URL.createObjectURL(stored.blob),
    });
    keptIds.add(stored.id);
  }

  for (const clip of saved.clips) {
    if (!keptIds.has(clip.assetId)) lostClips += 1;
  }

  return { assets, clipCount: saved.clips.length - lostClips, lostClips };
}

export function useProjectRestore(): RestoreApi {
  const [saved, setSaved] = useState<StoredProject | null>(null);
  const [offer, setOffer] = useState<RestoreOffer | null>(null);

  useEffect(() => {
    let alive = true;
    void loadProject().then((project) => {
      if (!alive || !project || project.clips.length === 0) return;
      const { lostClips } = rebuild(project);
      setSaved(project);
      setOffer({
        savedAt: project.savedAt,
        clipCount: project.clips.length - lostClips,
        assetCount: project.assets.filter((asset) => asset.blob).length,
        lostClips,
      });
    });
    return () => {
      alive = false;
    };
  }, []);

  const restore = useCallback(() => {
    if (!saved) return;
    const { assets } = rebuild(saved);
    const keptIds = new Set(assets.map((asset) => asset.id));

    useEditorStore.setState({ assets });
    useEditorStore.getState().loadProject({
      projectName: saved.projectName,
      aspectRatio: saved.aspectRatio,
      clips: saved.clips.filter((clip) => keptIds.has(clip.assetId)),
      overlays: saved.overlays ?? [],
      music: saved.music ?? null,
      transitions: saved.transitions ?? [],
    });

    setOffer(null);
    setSaved(null);
  }, [saved]);

  const discard = useCallback(() => {
    // Hide the offer only after the record is really gone, so a reload straight
    // afterwards cannot find it again.
    void clearProject().then(() => {
      setOffer(null);
      setSaved(null);
    });
  }, []);

  return { offer, restore, discard };
}
