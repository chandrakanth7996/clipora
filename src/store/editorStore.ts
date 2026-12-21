import { create } from 'zustand';
import {
  clamp,
  MIN_CLIP_DURATION,
  projectDuration,
  type AspectRatio,
  type Clip,
  type MediaAsset,
  type Project,
  type TextOverlay,
  type MusicTrack,
  type Transition,
  type TransitionType,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_TRANSITION_SEC,
  MAX_TRANSITION_SEC,
  clipDuration,
  maxTransitionFor,
} from '@/types/project';
import {
  canRedo,
  canUndo,
  HISTORY_LIMIT,
  record,
  snapshotOf,
  type HistoryState,
  type Snapshot,
} from '@/store/history';

interface EditorState extends HistoryState {
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  assets: MediaAsset[];
  overlays: TextOverlay[];
  music: MusicTrack | null;
  transitions: Transition[];
  selectedAssetId: string | null;
  selectedClipId: string | null;
  selectedOverlayId: string | null;
  playhead: number;
  importing: boolean;
  importError: string | null;

  setProjectName: (name: string) => void;
  setAspectRatio: (ratio: AspectRatio) => void;

  addAssets: (assets: MediaAsset[]) => void;
  /** Audio is stored as an asset but never becomes a clip. */
  addAudioAsset: (asset: MediaAsset) => void;
  removeAsset: (id: string) => void;
  selectAsset: (id: string | null) => void;

  appendClip: (assetId: string) => void;
  trimClip: (clipId: string, sourceInSec: number, sourceOutSec: number) => void;
  updateClip: (clipId: string, patch: Partial<Pick<Clip, 'volume' | 'look'>>) => void;
  splitClipAt: (time: number) => void;
  removeClip: (clipId: string) => void;
  moveClip: (fromIndex: number, toIndex: number) => void;
  selectClip: (id: string | null) => void;
  setPlayhead: (time: number) => void;

  addTransition: (afterClipId: string, type?: TransitionType) => void;
  updateTransition: (afterClipId: string, patch: Partial<Omit<Transition, 'afterClipId'>>) => void;
  removeTransition: (afterClipId: string) => void;

  setMusic: (assetId: string) => void;
  updateMusic: (patch: Partial<Omit<MusicTrack, 'id' | 'assetId'>>) => void;
  removeMusic: () => void;

  addOverlay: () => void;
  updateOverlay: (id: string, patch: Partial<TextOverlay>) => void;
  removeOverlay: (id: string) => void;
  selectOverlay: (id: string | null) => void;

  setImporting: (importing: boolean) => void;
  setImportError: (message: string | null) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  /** Replaces the project wholesale, used by restore. Not an undoable step. */
  loadProject: (snapshot: Snapshot) => void;
  /** Everything the autosave needs, without the history. */
  currentSnapshot: () => Snapshot;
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

export const useEditorStore = create<EditorState>((set, get) => ({
  projectName: initialProject.name,
  aspectRatio: initialProject.aspectRatio,
  clips: [],
  overlays: [],
  music: null,
  transitions: [],
  assets: [],
  selectedAssetId: null,
  selectedClipId: null,
  selectedOverlayId: null,
  playhead: 0,
  importing: false,
  importError: null,

  past: [],
  future: [],
  lastCommit: null,

  setProjectName: (projectName) =>
    set((state) => ({ projectName, ...record(state, 'project-name') })),

  setAspectRatio: (aspectRatio) =>
    set((state) => ({ aspectRatio, ...record(state, 'aspect-ratio') })),

  addAssets: (incoming) =>
    set((state) => {
      const newClips = incoming.map(clipFor);
      const first = incoming[0];

      // An empty project adopts the shape of its first clip.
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
        ...record(state, 'import'),
      };
    }),

  addAudioAsset: (asset) =>
    set((state) => ({ assets: [...state.assets, asset] })),

  removeAsset: (id) =>
    set((state) => {
      const target = state.assets.find((asset) => asset.id === id);
      if (target) URL.revokeObjectURL(target.objectUrl);

      const assets = state.assets.filter((asset) => asset.id !== id);
      const clips = state.clips.filter((clip) => clip.assetId !== id);

      const keptIds = new Set(clips.map((clip) => clip.id));
      const transitions = state.transitions.filter((item) => keptIds.has(item.afterClipId));

      return {
        assets,
        clips,
        transitions,
        selectedAssetId:
          state.selectedAssetId === id ? (assets[0]?.id ?? null) : state.selectedAssetId,
        selectedClipId:
          state.selectedClipId && clips.some((clip) => clip.id === state.selectedClipId)
            ? state.selectedClipId
            : (clips[0]?.id ?? null),
        playhead: Math.min(state.playhead, projectDuration(clips, state.transitions)),
        ...record(state, 'remove-asset'),
      };
    }),

  selectAsset: (selectedAssetId) => set({ selectedAssetId }),

  appendClip: (assetId) =>
    set((state) => {
      const asset = state.assets.find((item) => item.id === assetId);
      if (!asset) return state;
      const clip = clipFor(asset);
      return {
        clips: [...state.clips, clip],
        selectedClipId: clip.id,
        ...record(state, 'append'),
      };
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
      return {
        clips,
        playhead: Math.min(state.playhead, projectDuration(clips, state.transitions)),
        ...record(state, `trim:${clipId}`),
      };
    }),

  updateClip: (clipId, patch) =>
    set((state) => {
      if (!state.clips.some((clip) => clip.id === clipId)) return state;
      return {
        clips: state.clips.map((clip) =>
          clip.id === clipId ? { ...clip, ...patch } : clip,
        ),
        ...record(state, `clip:${clipId}`),
      };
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
          const right: Clip = { ...clip, id: crypto.randomUUID(), sourceInSec: cutAt };
          const clips = [...state.clips];
          clips.splice(index, 1, left, right);

          // The transition sat after the clip that was just cut. It now sits
          // after the right-hand piece, clamped because that piece is shorter.
          const nextClip = clips[index + 2];
          const limit = Math.min(
            clipDuration(right) / 2,
            nextClip ? clipDuration(nextClip) / 2 : MAX_TRANSITION_SEC,
          );
          const transitions = state.transitions.map((item) =>
            item.afterClipId === clip.id
              ? {
                  ...item,
                  afterClipId: right.id,
                  durationSec: Math.min(item.durationSec, limit),
                }
              : item,
          );

          return {
            clips,
            transitions,
            selectedClipId: right.id,
            ...record(state, 'split'),
          };
        }
        elapsed += duration;
      }
      return state;
    }),

  removeClip: (clipId) =>
    set((state) => {
      const clips = state.clips.filter((clip) => clip.id !== clipId);
      const kept = new Set(clips.map((clip) => clip.id));
      // A transition lives on the boundary after a clip; with that clip gone
      // the boundary is gone too.
      const transitions = state.transitions.filter((item) => kept.has(item.afterClipId));

      return {
        clips,
        transitions,
        selectedClipId:
          state.selectedClipId === clipId ? (clips[0]?.id ?? null) : state.selectedClipId,
        playhead: Math.min(state.playhead, projectDuration(clips, state.transitions)),
        ...record(state, 'remove-clip'),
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
      return { clips, ...record(state, 'move') };
    }),

  selectClip: (selectedClipId) =>
    set({ selectedClipId, selectedOverlayId: null }),
  setPlayhead: (playhead) => set({ playhead }),

  addTransition: (afterClipId, type = 'fade') =>
    set((state) => {
      const index = state.clips.findIndex((clip) => clip.id === afterClipId);
      if (index === -1 || index === state.clips.length - 1) return state;

      const existing = state.transitions.find((item) => item.afterClipId === afterClipId);
      const wanted = { ...(existing ?? { afterClipId, type, durationSec: DEFAULT_TRANSITION_SEC }) };
      wanted.type = type;

      const limit = maxTransitionFor(state.clips, index, [wanted]);
      if (limit <= 0) return state;

      const transitions = existing
        ? state.transitions.map((item) =>
            item.afterClipId === afterClipId ? { ...item, type } : item,
          )
        : [...state.transitions, wanted];

      return { transitions, ...record(state, `transition:${afterClipId}`) };
    }),

  updateTransition: (afterClipId, patch) =>
    set((state) => ({
      transitions: state.transitions.map((item) =>
        item.afterClipId === afterClipId ? { ...item, ...patch } : item,
      ),
      ...record(state, `transition:${afterClipId}`),
    })),

  removeTransition: (afterClipId) =>
    set((state) => ({
      transitions: state.transitions.filter((item) => item.afterClipId !== afterClipId),
      ...record(state, 'remove-transition'),
    })),

  setMusic: (assetId) =>
    set((state) => {
      const asset = state.assets.find((item) => item.id === assetId);
      if (!asset) return state;
      return {
        music: {
          id: state.music?.id ?? crypto.randomUUID(),
          assetId,
          startTime: 0,
          volume: state.music?.volume ?? DEFAULT_MUSIC_VOLUME,
          fadeOutSec: state.music?.fadeOutSec ?? 1.5,
        },
        ...record(state, 'set-music'),
      };
    }),

  updateMusic: (patch) =>
    set((state) => {
      if (!state.music) return state;
      return {
        music: { ...state.music, ...patch },
        ...record(state, 'music'),
      };
    }),

  removeMusic: () =>
    set((state) => ({
      music: null,
      ...record(state, 'remove-music'),
    })),

  addOverlay: () =>
    set((state) => {
      const total = projectDuration(state.clips);
      const start = Math.max(0, Math.min(state.playhead, Math.max(0, total - 0.5)));
      const end = total > 0 ? Math.min(start + 3, total) : start + 3;

      const overlay: TextOverlay = {
        id: crypto.randomUUID(),
        text: 'Your text',
        startTime: start,
        endTime: Math.max(end, start + 0.5),
        x: 0.5,
        y: 0.5,
        sizePct: 0.07,
        color: '#ffffff',
        weight: 'bold',
        align: 'center',
        background: false,
      };

      return {
        overlays: [...state.overlays, overlay],
        selectedOverlayId: overlay.id,
        ...record(state, 'add-text'),
      };
    }),

  updateOverlay: (id, patch) =>
    set((state) => {
      if (!state.overlays.some((overlay) => overlay.id === id)) return state;
      return {
        overlays: state.overlays.map((overlay) =>
          overlay.id === id ? { ...overlay, ...patch } : overlay,
        ),
        ...record(state, `text:${id}`),
      };
    }),

  removeOverlay: (id) =>
    set((state) => ({
      overlays: state.overlays.filter((overlay) => overlay.id !== id),
      selectedOverlayId:
        state.selectedOverlayId === id ? null : state.selectedOverlayId,
      ...record(state, 'remove-text'),
    })),

  selectOverlay: (selectedOverlayId) =>
    set({ selectedOverlayId, selectedClipId: null }),

  setImporting: (importing) => set({ importing }),
  setImportError: (importError) => set({ importError }),

  undo: () =>
    set((state) => {
      const previous = state.past[state.past.length - 1];
      if (!previous) return state;

      const current = snapshotOf(state);
      const clips = previous.clips;

      return {
        projectName: previous.projectName,
        aspectRatio: previous.aspectRatio,
        clips,
        overlays: previous.overlays,
        music: previous.music,
        transitions: previous.transitions,
        past: state.past.slice(0, -1),
        future: [current, ...state.future].slice(0, HISTORY_LIMIT),
        lastCommit: null,
        selectedClipId:
          state.selectedClipId && clips.some((clip) => clip.id === state.selectedClipId)
            ? state.selectedClipId
            : (clips[0]?.id ?? null),
        playhead: Math.min(state.playhead, projectDuration(clips, state.transitions)),
      };
    }),

  redo: () =>
    set((state) => {
      const next = state.future[0];
      if (!next) return state;

      const current = snapshotOf(state);
      const clips = next.clips;

      return {
        projectName: next.projectName,
        aspectRatio: next.aspectRatio,
        clips,
        overlays: next.overlays,
        music: next.music,
        transitions: next.transitions,
        past: [...state.past, current].slice(-HISTORY_LIMIT),
        future: state.future.slice(1),
        lastCommit: null,
        selectedClipId:
          state.selectedClipId && clips.some((clip) => clip.id === state.selectedClipId)
            ? state.selectedClipId
            : (clips[0]?.id ?? null),
        playhead: Math.min(state.playhead, projectDuration(clips, state.transitions)),
      };
    }),

  canUndo: () => canUndo(get()),
  canRedo: () => canRedo(get()),

  loadProject: (snapshot) =>
    set({
      projectName: snapshot.projectName,
      aspectRatio: snapshot.aspectRatio,
      clips: snapshot.clips,
      overlays: snapshot.overlays ?? [],
      music: snapshot.music ?? null,
      transitions: snapshot.transitions ?? [],
      past: [],
      future: [],
      lastCommit: null,
      playhead: 0,
      selectedClipId: snapshot.clips[0]?.id ?? null,
    }),

  currentSnapshot: () => snapshotOf(get()),
}));
