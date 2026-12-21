import { describe, expect, it } from 'vitest';
import {
  canRedo,
  canUndo,
  COALESCE_MS,
  HISTORY_LIMIT,
  record,
  snapshotOf,
  type HistoryState,
  type Snapshot,
} from '@/store/history';

const empty: Snapshot & HistoryState = {
  projectName: 'P',
  aspectRatio: '16:9',
  clips: [],
  overlays: [],
  music: null,
  transitions: [],
  past: [],
  future: [],
  lastCommit: null,
};

describe('snapshotOf', () => {
  it('keeps only the undoable parts', () => {
    const snapshot = snapshotOf({
      projectName: 'Holiday',
      aspectRatio: '9:16',
      clips: [{ id: 'c1', assetId: 'a1', sourceInSec: 0, sourceOutSec: 5 }],
      overlays: [],
      music: null,
  transitions: [],
    });
    expect(Object.keys(snapshot).sort()).toEqual([
      'aspectRatio',
      'clips',
      'music',
      'overlays',
      'projectName',
      'transitions',
    ]);
  });
});

describe('record', () => {
  it('pushes the previous state onto the past', () => {
    const next = record(empty, null, 1000);
    expect(next.past).toHaveLength(1);
    expect(next.past[0].projectName).toBe('P');
    expect(canUndo(next)).toBe(true);
  });

  it('merges repeats of the same key inside the window', () => {
    let state = record(empty, 'trim:c1', 1000);
    state = record({ ...empty, ...state }, 'trim:c1', 1100);
    state = record({ ...empty, ...state }, 'trim:c1', 1200);
    expect(state.past).toHaveLength(1);
  });

  it('starts a new step once the window passes', () => {
    let state = record(empty, 'trim:c1', 1000);
    state = record({ ...empty, ...state }, 'trim:c1', 1000 + COALESCE_MS + 1);
    expect(state.past).toHaveLength(2);
  });

  it('never merges different keys', () => {
    let state = record(empty, 'trim:c1', 1000);
    state = record({ ...empty, ...state }, 'trim:c2', 1010);
    expect(state.past).toHaveLength(2);
  });

  it('clears the redo stack when a new edit lands', () => {
    const withFuture: Snapshot & HistoryState = {
      ...empty,
      past: [snapshotOf(empty)],
      future: [snapshotOf(empty)],
      lastCommit: null,
    };
    const next = record(withFuture, 'split', 5000);
    expect(next.future).toEqual([]);
  });

  it('drops the oldest step past the limit', () => {
    let state: Snapshot & HistoryState = { ...empty };
    for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
      state = { ...state, ...record(state, null, 10_000 + index) };
    }
    expect(state.past).toHaveLength(HISTORY_LIMIT);
  });

  it('reports nothing to redo on a fresh history', () => {
    expect(canRedo(empty)).toBe(false);
  });
});
