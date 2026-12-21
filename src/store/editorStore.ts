import { create } from 'zustand';
import {
  clamp,
  MIN_CLIP_DURATION,
  projectDuration,
  type AspectRatio,
  type Clip,
  type MediaAsset,
  type Project,
} from '@/types/project';

interface EditorState {
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  assets: MediaAsset[];
  selectedAssetId: string | null;
  selectedClipId: string | null;
  playhead: number;
  importing: boolean;
  importError: string | null;

  setProjectName: (name: string) => void;
  setAspectRatio: (ratio: AspectRatio) => void;

  addAssets: (assets: MediaAsset[]) => void;
  removeAsset: (id: string) => void;
  selectAsset: (id: string | null) => void;

  appendClip: (assetId: string) => void;
  trimClip: (clipId: string, sourceInSec: number, sourceOutSec: number) => void;
  splitClipAt: (time: number) => void;
  removeClip: (clipId: string) => void;
  moveClip: (fromIndex: number, toIndex: number) => void;
  selectClip: (id: string | null) => void;
  setPlayhead: (time: number) => void;

  setImporting: (importing: boolean) => void;
  setImportError: (message: string | null) => void;
}

export const initialProject: Project = {
  schemaVersion: 1,
  id: crypto.randomUUID(),
  name: 'Untitled project',
  aspectRatio: '16:9',
  clips: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function clipFor(asset: MediaAsset): Clip {
  return {
    id: crypto.randomUUID(),
    assetId: asset.id,
    sourceInSec: 0,
    sourceOutSec: asset.durationSec,
  };
}

export const useEditorStore = create<EditorState>((set) => ({
  projectName: initialProject.name,
  aspectRatio: initialProject.aspectRatio,
  clips: [],
  assets: [],
  selectedAssetId: null,
  selectedClipId: null,
  playhead: 0,
  importing: false,
  importError: null,

  setProjectName: (projectName) => set({ projectName }),
  setAspectRatio: (aspectRatio) => set({ aspectRatio }),

  addAssets: (incoming) =>
    set((state) => {
      const newClips = incoming.map(clipFor);
      const first = incoming[0];

      // An empty project adopts the shape of its first clip, so a portrait
      // video opens in a portrait canvas instead of a letterboxed band.
      const aspectRatio =
        state.clips.length === 0 && first
          ? first.width > first.height * 1.05
            ? '16:9'
            : first.height > first.width * 1.05
              ? '9:16'
              : '1:1'
          : state.aspectRatio;

      return {
        assets: [...state.assets, ...incoming],
        clips: [...state.clips, ...newClips],
        aspectRatio,
        selectedAssetId: state.selectedAssetId ?? first?.id ?? null,
        selectedClipId: state.selectedClipId ?? newClips[0]?.id ?? null,
      };
    }),

  removeAsset: (id) =>
    set((state) => {
      const target = state.assets.find((asset) => asset.id === id);
      if (target) URL.revokeObjectURL(target.objectUrl);

      const assets = state.assets.filter((asset) => asset.id !== id);
      const clips = state.clips.filter((clip) => clip.assetId !== id);

      return {
        assets,
        clips,
        selectedAssetId:
          state.selectedAssetId === id ? (assets[0]?.id ?? null) : state.selectedAssetId,
        selectedClipId:
          state.selectedClipId && clips.some((clip) => clip.id === state.selectedClipId)
            ? state.selectedClipId
            : (clips[0]?.id ?? null),
        playhead: Math.min(state.playhead, projectDuration(clips)),
      };
    }),

  selectAsset: (selectedAssetId) => set({ selectedAssetId }),

  appendClip: (assetId) =>
    set((state) => {
      const asset = state.assets.find((item) => item.id === assetId);
      if (!asset) return state;
      const clip = clipFor(asset);
      return { clips: [...state.clips, clip], selectedClipId: clip.id };
    }),

  trimClip: (clipId, sourceInSec, sourceOutSec) =>
    set((state) => {
      const clip = state.clips.find((item) => item.id === clipId);
      if (!clip) return state;
      const asset = state.assets.find((item) => item.id === clip.assetId);
      const assetEnd = asset?.durationSec ?? sourceOutSec;

      const start = clamp(sourceInSec, 0, Math.max(0, assetEnd - MIN_CLIP_DURATION));
      const end = clamp(sourceOutSec, start + MIN_CLIP_DURATION, assetEnd);

      const clips = state.clips.map((item) =>
        item.id === clipId ? { ...item, sourceInSec: start, sourceOutSec: end } : item,
      );
      return { clips, playhead: Math.min(state.playhead, projectDuration(clips)) };
    }),

  splitClipAt: (time) =>
    set((state) => {
      if (state.clips.length === 0) return state;

      let elapsed = 0;
      for (let index = 0; index < state.clips.length; index += 1) {
        const clip = state.clips[index];
        const duration = clip.sourceOutSec - clip.sourceInSec;
        const offset = time - elapsed;

        if (offset > MIN_CLIP_DURATION && offset < duration - MIN_CLIP_DURATION) {
          const cutAt = clip.sourceInSec + offset;
          const left: Clip = { ...clip, id: crypto.randomUUID(), sourceOutSec: cutAt };
          const right: Clip = {
            ...clip,
            id: crypto.randomUUID(),
            sourceInSec: cutAt,
          };
          const clips = [...state.clips];
          clips.splice(index, 1, left, right);
          return { clips, selectedClipId: right.id };
        }
        elapsed += duration;
      }
      return state;
    }),

  removeClip: (clipId) =>
    set((state) => {
      const clips = state.clips.filter((clip) => clip.id !== clipId);
      return {
        clips,
        selectedClipId:
          state.selectedClipId === clipId ? (clips[0]?.id ?? null) : state.selectedClipId,
        playhead: Math.min(state.playhead, projectDuration(clips)),
      };
    }),

  moveClip: (fromIndex, toIndex) =>
    set((state) => {
      const clips = [...state.clips];
      if (
        fromIndex < 0 ||
        fromIndex >= clips.length ||
        toIndex < 0 ||
        toIndex >= clips.length ||
        fromIndex === toIndex
      ) {
        return state;
      }
      const [moved] = clips.splice(fromIndex, 1);
      clips.splice(toIndex, 0, moved);
      return { clips };
    }),

  selectClip: (selectedClipId) => set({ selectedClipId }),
  setPlayhead: (playhead) => set({ playhead }),

  setImporting: (importing) => set({ importing }),
  setImportError: (importError) => set({ importError }),
}));
