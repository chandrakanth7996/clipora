import { useCallback, useEffect, useState } from 'react';
import {
  UnsupportedProjectError,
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
  /** Set when a saved project could not be read, so the user is told why. */
  notice: string | null;
}

/**
 * Counts what a restore would bring back without touching the blobs.
 * Creating object URLs here would pin every asset in memory and leak them.
 */
export function surveyProject(saved: StoredProject): {
  clipCount: number;
  lostClips: number;
  assetCount: number;
} {
  const kept = new Set(saved.assets.filter((asset) => asset.blob).map((asset) => asset.id));
  let lostClips = 0;
  for (const clip of saved.clips) {
    if (!kept.has(clip.assetId)) lostClips += 1;
  }
  return {
    clipCount: saved.clips.length - lostClips,
    lostClips,
    assetCount: kept.size,
  };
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
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void loadProject()
      .then((project) => {
        if (!alive || !project || project.clips.length === 0) return;
        const survey = surveyProject(project);
        setSaved(project);
        setOffer({
          savedAt: project.savedAt,
          clipCount: survey.clipCount,
          assetCount: survey.assetCount,
          lostClips: survey.lostClips,
        });
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setNotice(
          error instanceof UnsupportedProjectError
            ? error.message
            : 'A saved project could not be read and was left untouched.',
        );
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

  return { offer, restore, discard, notice };
}
