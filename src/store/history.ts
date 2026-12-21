import type {
  AspectRatio,
  Clip,
  MusicTrack,
  TextOverlay,
  Transition,
} from '@/types/project';

/** The part of the project that undo/redo restores. Selection and playhead do not belong here. */
export interface Snapshot {
  projectName: string;
  aspectRatio: AspectRatio;
  clips: Clip[];
  overlays: TextOverlay[];
  music: MusicTrack | null;
  transitions: Transition[];
}

export interface HistoryState {
  past: Snapshot[];
  future: Snapshot[];
  /** Used to merge a burst of small edits into one undo step. */
  lastCommit: { key: string; at: number } | null;
}

export const HISTORY_LIMIT = 50;
export const COALESCE_MS = 800;

export function snapshotOf(state: Snapshot): Snapshot {
  return {
    projectName: state.projectName,
    aspectRatio: state.aspectRatio,
    clips: state.clips,
    overlays: state.overlays,
    music: state.music,
    transitions: state.transitions,
  };
}

/**
 * Records an undo step.
 *
 * `key` names the kind of edit. Repeated edits with the same key inside
 * COALESCE_MS replace each other instead of stacking — dragging a trim handle
 * produces dozens of store updates and should be one undo, not forty.
 */
export function record(
  state: Snapshot & HistoryState,
  key: string | null,
  now: number = Date.now(),
): HistoryState {
  const coalescing =
    key !== null &&
    state.lastCommit !== null &&
    state.lastCommit.key === key &&
    now - state.lastCommit.at < COALESCE_MS;

  if (coalescing) {
    return {
      past: state.past,
      future: [],
      lastCommit: { key, at: now },
    };
  }

  const past = [...state.past, snapshotOf(state)];
  if (past.length > HISTORY_LIMIT) past.shift();

  return {
    past,
    future: [],
    lastCommit: key === null ? null : { key, at: now },
  };
}

export function canUndo(state: HistoryState): boolean {
  return state.past.length > 0;
}

export function canRedo(state: HistoryState): boolean {
  return state.future.length > 0;
}
