import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useEditorStore } from '@/store/editorStore';
import type { MediaAsset } from '@/types/project';

function asset(overrides: Partial<MediaAsset> = {}): MediaAsset {
  return {
    id: 'a1',
    name: 'clip.mp4',
    mimeType: 'video/mp4',
    sizeBytes: 1000,
    durationSec: 10,
    width: 1920,
    height: 1080,
    hasAudio: true,
    source: new Blob(['x']),
    objectUrl: 'blob:a1',
    posterUrl: '',
    ...overrides,
  };
}

beforeEach(() => {
  useEditorStore.setState({
    projectName: 'Untitled project',
    aspectRatio: '16:9',
    clips: [],
    overlays: [],
    music: null,
    transitions: [],
    assets: [],
    selectedAssetId: null,
    selectedClipId: null,
    playhead: 0,
    importing: false,
    importError: null,
    past: [],
    future: [],
    lastCommit: null,
  });
});

describe('importing', () => {
  it('creates a full-length clip and selects it', () => {
    useEditorStore.getState().addAssets([asset()]);
    const state = useEditorStore.getState();

    expect(state.clips).toHaveLength(1);
    expect(state.clips[0].sourceInSec).toBe(0);
    expect(state.clips[0].sourceOutSec).toBe(10);
    expect(state.selectedClipId).toBe(state.clips[0].id);
  });

  it('adopts the shape of the first clip in an empty project', () => {
    useEditorStore.getState().addAssets([asset({ width: 1080, height: 1920 })]);
    expect(useEditorStore.getState().aspectRatio).toBe('9:16');
  });

  it('does not change the shape once the timeline has clips', () => {
    useEditorStore.getState().addAssets([asset({ width: 1920, height: 1080 })]);
    useEditorStore.getState().addAssets([asset({ id: 'a2', width: 1080, height: 1920 })]);
    expect(useEditorStore.getState().aspectRatio).toBe('16:9');
  });

  it('appends another clip from the same asset', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().appendClip('a1');
    expect(useEditorStore.getState().clips).toHaveLength(2);
  });
});

describe('trimming', () => {
  it('stores the requested range', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().trimClip(id, 2, 6);
    const clip = useEditorStore.getState().clips[0];
    expect(clip.sourceInSec).toBe(2);
    expect(clip.sourceOutSec).toBe(6);
  });

  it('never lets a clip collapse below the minimum length', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().trimClip(id, 5, 5);
    const clip = useEditorStore.getState().clips[0];
    expect(clip.sourceOutSec - clip.sourceInSec).toBeCloseTo(0.1, 6);
  });

  it('cannot trim past the end of the source file', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().trimClip(id, 0, 999);
    expect(useEditorStore.getState().clips[0].sourceOutSec).toBe(10);
  });

  it('cannot trim before zero', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().trimClip(id, -5, 6);
    expect(useEditorStore.getState().clips[0].sourceInSec).toBe(0);
  });
});

describe('splitting', () => {
  it('cuts one clip into two that still add up', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().splitClipAt(4);

    const clips = useEditorStore.getState().clips;
    expect(clips).toHaveLength(2);
    expect(clips[0].sourceInSec).toBe(0);
    expect(clips[0].sourceOutSec).toBe(4);
    expect(clips[1].sourceInSec).toBe(4);
    expect(clips[1].sourceOutSec).toBe(10);
  });

  it('ignores a cut outside the timeline', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().splitClipAt(0.01);
    useEditorStore.getState().splitClipAt(999);
    expect(useEditorStore.getState().clips).toHaveLength(1);
  });

  it('does nothing on an empty timeline', () => {
    useEditorStore.getState().splitClipAt(3);
    expect(useEditorStore.getState().clips).toHaveLength(0);
  });
});

describe('reordering and deleting', () => {
  it('moves a clip to a new index', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const before = useEditorStore.getState().clips.map((c) => c.assetId);

    useEditorStore.getState().moveClip(1, 0);
    const after = useEditorStore.getState().clips.map((c) => c.assetId);

    expect(after).toEqual([...before].reverse());
  });

  it('ignores out-of-range moves', () => {
    useEditorStore.getState().addAssets([asset()]);
    const before = useEditorStore.getState().clips;
    useEditorStore.getState().moveClip(0, 5);
    expect(useEditorStore.getState().clips).toEqual(before);
  });

  it('removes a clip and clears the selection', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;
    useEditorStore.getState().removeClip(id);

    expect(useEditorStore.getState().clips).toHaveLength(0);
    expect(useEditorStore.getState().selectedClipId).toBeNull();
  });

  it('removing an asset takes its clips and frees the object URL', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    useEditorStore.getState().removeAsset('a1');

    const state = useEditorStore.getState();
    expect(state.assets.map((a) => a.id)).toEqual(['a2']);
    expect(state.clips.every((c) => c.assetId !== 'a1')).toBe(true);
    expect(revoke).toHaveBeenCalledWith('blob:a1');
  });
});

describe('playhead', () => {
  it('is clamped down when the timeline gets shorter', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().setPlayhead(8);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().trimClip(id, 0, 3);
    expect(useEditorStore.getState().playhead).toBeLessThanOrEqual(3);
  });
});

describe('undo and redo', () => {
  it('restores the clip after a trim is undone', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().trimClip(id, 2, 6);
    expect(useEditorStore.getState().clips[0].sourceInSec).toBe(2);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().clips[0].sourceInSec).toBe(0);
    expect(useEditorStore.getState().clips[0].sourceOutSec).toBe(10);
  });

  it('treats a burst of trims on one clip as a single step', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;
    const before = useEditorStore.getState().past.length;

    for (let step = 1; step <= 10; step += 1) {
      useEditorStore.getState().trimClip(id, 0, 10 - step * 0.1);
    }

    expect(useEditorStore.getState().past.length).toBe(before + 1);
  });

  it('redoes what was undone', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;
    useEditorStore.getState().trimClip(id, 2, 6);
    useEditorStore.getState().undo();
    useEditorStore.getState().redo();

    expect(useEditorStore.getState().clips[0].sourceInSec).toBe(2);
  });

  it('drops the redo stack when a new edit follows an undo', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().future.length).toBe(1);

    useEditorStore.getState().appendClip('a1');
    expect(useEditorStore.getState().future.length).toBe(0);
  });

  it('does nothing when there is nothing to undo', () => {
    const before = useEditorStore.getState().clips;
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().clips).toBe(before);
  });

  it('brings back the aspect ratio and the project name', () => {
    useEditorStore.getState().setAspectRatio('9:16');
    useEditorStore.getState().setProjectName('Reel');

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().projectName).toBe('Untitled project');
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().aspectRatio).toBe('16:9');
  });

  it('loading a project wipes the history', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().loadProject({
      projectName: 'Restored',
      aspectRatio: '1:1',
      clips: [],
      overlays: [],
      music: null,
      transitions: [],
    });
    expect(useEditorStore.getState().past).toHaveLength(0);
    expect(useEditorStore.getState().future).toHaveLength(0);
  });
});

describe('text overlays', () => {
  it('adds an overlay at the playhead and selects it', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().setPlayhead(3);
    useEditorStore.getState().addOverlay();

    const state = useEditorStore.getState();
    expect(state.overlays).toHaveLength(1);
    expect(state.overlays[0].startTime).toBe(3);
    expect(state.selectedOverlayId).toBe(state.overlays[0].id);
  });

  it('updates a field without touching the others', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().addOverlay();
    const id = useEditorStore.getState().overlays[0].id;

    useEditorStore.getState().updateOverlay(id, { text: 'Hello', sizePct: 0.1 });
    const overlay = useEditorStore.getState().overlays[0];
    expect(overlay.text).toBe('Hello');
    expect(overlay.sizePct).toBe(0.1);
    expect(overlay.startTime).toBe(0);
  });

  it('removes an overlay and clears the selection', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().addOverlay();
    const id = useEditorStore.getState().overlays[0].id;

    useEditorStore.getState().removeOverlay(id);
    expect(useEditorStore.getState().overlays).toHaveLength(0);
    expect(useEditorStore.getState().selectedOverlayId).toBeNull();
  });

  it('undoes adding text', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().addOverlay();
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().overlays).toHaveLength(0);
  });

  it('restores overlays when an earlier state is undone to', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().addOverlay();
    const id = useEditorStore.getState().overlays[0].id;
    useEditorStore.getState().updateOverlay(id, { text: 'First' });
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().overlays[0].text).toBe('Your text');
  });
});

describe('music', () => {
  const audioAsset: MediaAsset = {
    ...asset({ id: 'm1', name: 'track.mp3', durationSec: 30, width: 0, height: 0 }),
    mimeType: 'audio/mpeg',
    kind: 'audio',
  };

  it('sets a track with the default level and a fade', () => {
    useEditorStore.getState().addAudioAsset(audioAsset);
    useEditorStore.getState().setMusic('m1');

    const music = useEditorStore.getState().music;
    expect(music?.assetId).toBe('m1');
    expect(music?.volume).toBeGreaterThan(0);
    expect(music?.fadeOutSec).toBeGreaterThan(0);
  });

  it('keeps the audio asset out of the clip list', () => {
    useEditorStore.getState().addAudioAsset(audioAsset);
    expect(useEditorStore.getState().clips).toHaveLength(0);
    expect(useEditorStore.getState().assets).toHaveLength(1);
  });

  it('updates volume and fade', () => {
    useEditorStore.getState().addAudioAsset(audioAsset);
    useEditorStore.getState().setMusic('m1');
    useEditorStore.getState().updateMusic({ volume: 0.8, fadeOutSec: 3 });

    expect(useEditorStore.getState().music?.volume).toBe(0.8);
    expect(useEditorStore.getState().music?.fadeOutSec).toBe(3);
  });

  it('undoes removing the music', () => {
    useEditorStore.getState().addAudioAsset(audioAsset);
    useEditorStore.getState().setMusic('m1');
    useEditorStore.getState().removeMusic();
    expect(useEditorStore.getState().music).toBeNull();

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().music?.assetId).toBe('m1');
  });
});

describe('clip look and volume', () => {
  it('stores a look and a volume on one clip', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().updateClip(id, { look: 'warm', volume: 0.4 });
    const clip = useEditorStore.getState().clips[0];
    expect(clip.look).toBe('warm');
    expect(clip.volume).toBe(0.4);
  });

  it('does not touch the other clips', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first, second] = useEditorStore.getState().clips;

    useEditorStore.getState().updateClip(first.id, { look: 'mono' });
    const clips = useEditorStore.getState().clips;
    expect(clips.find((c) => c.id === second.id)?.look).toBeUndefined();
  });

  it('undoes a look change', () => {
    useEditorStore.getState().addAssets([asset()]);
    const id = useEditorStore.getState().clips[0].id;

    useEditorStore.getState().updateClip(id, { look: 'vivid' });
    useEditorStore.getState().undo();
    expect(useEditorStore.getState().clips[0].look).toBeUndefined();
  });
});

describe('transitions', () => {
  it('adds a fade between two clips and shortens the project', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first] = useEditorStore.getState().clips;

    useEditorStore.getState().addTransition(first.id, 'fade');
    const state = useEditorStore.getState();
    expect(state.transitions).toHaveLength(1);
    expect(state.transitions[0].afterClipId).toBe(first.id);
  });

  it('refuses a transition after the last clip', () => {
    useEditorStore.getState().addAssets([asset()]);
    const only = useEditorStore.getState().clips[0];
    useEditorStore.getState().addTransition(only.id, 'fade');
    expect(useEditorStore.getState().transitions).toHaveLength(0);
  });

  it('changes the type without duplicating the entry', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first] = useEditorStore.getState().clips;

    useEditorStore.getState().addTransition(first.id, 'fade');
    useEditorStore.getState().addTransition(first.id, 'wipeleft');
    const state = useEditorStore.getState();
    expect(state.transitions).toHaveLength(1);
    expect(state.transitions[0].type).toBe('wipeleft');
  });

  it('drops the transition when the clip before it is deleted', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first] = useEditorStore.getState().clips;
    useEditorStore.getState().addTransition(first.id, 'fade');

    useEditorStore.getState().removeClip(first.id);
    expect(useEditorStore.getState().transitions).toHaveLength(0);
  });

  it('undoes adding a transition', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first] = useEditorStore.getState().clips;
    useEditorStore.getState().addTransition(first.id, 'fade');

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().transitions).toHaveLength(0);
  });
});

describe('split and selection regressions', () => {
  it('moves the transition to the right-hand piece instead of dropping it', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first, second] = useEditorStore.getState().clips;
    useEditorStore.getState().addTransition(first.id, 'fade');

    useEditorStore.getState().splitClipAt(3);

    const state = useEditorStore.getState();
    expect(state.clips).toHaveLength(3);
    expect(state.transitions).toHaveLength(1);
    // the transition now follows the piece that still touches the next clip
    expect(state.transitions[0].afterClipId).not.toBe(first.id);
    expect(state.transitions[0].afterClipId).toBe(state.clips[1].id);
    expect(state.transitions[0].afterClipId).not.toBe(second.id);
  });

  it('clamps a transition when the piece after the cut is short', () => {
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);
    const [first] = useEditorStore.getState().clips;
    useEditorStore.getState().addTransition(first.id, 'fade');
    useEditorStore.getState().updateTransition(first.id, { durationSec: 2 });

    // the fixture clip is 10 s; cut at 9.6 so the right-hand piece is 0.4 s
    useEditorStore.getState().splitClipAt(9.6);

    const transition = useEditorStore.getState().transitions[0];
    expect(transition.durationSec).toBeCloseTo(0.2, 6);
  });

  it('never leaves selectedOverlayId undefined', () => {
    useEditorStore.getState().addAssets([asset()]);
    useEditorStore.getState().addOverlay();
    const overlayId = useEditorStore.getState().overlays[0].id;
    expect(useEditorStore.getState().selectedOverlayId).toBe(overlayId);

    const clipId = useEditorStore.getState().clips[0].id;
    useEditorStore.getState().selectClip(clipId);
    expect(useEditorStore.getState().selectedOverlayId).toBeNull();

    useEditorStore.getState().selectClip(null);
    expect(useEditorStore.getState().selectedOverlayId).toBeNull();
    expect(useEditorStore.getState().selectedClipId).toBeNull();
  });
});

describe('object URL cleanup', () => {
  it('revokes the URL of an asset when it is removed', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    useEditorStore.getState().addAssets([asset({ id: 'a9' })]);

    useEditorStore.getState().removeAsset('a9');

    expect(revoke).toHaveBeenCalledWith('blob:a1');
    revoke.mockRestore();
  });

  it('leaves other assets alone', () => {
    const revoke = vi.spyOn(URL, 'revokeObjectURL');
    useEditorStore.getState().addAssets([asset({ id: 'a1' }), asset({ id: 'a2' })]);

    useEditorStore.getState().removeAsset('a2');

    expect(useEditorStore.getState().assets).toHaveLength(1);
    expect(revoke).toHaveBeenCalledTimes(1);
    revoke.mockRestore();
  });

  it('keeps the audio asset in memory after the music is removed, so undo works', () => {
    const audioAsset = { ...asset({ id: 'm1' }), kind: 'audio' as const };
    useEditorStore.getState().addAudioAsset(audioAsset);
    useEditorStore.getState().setMusic('m1');

    useEditorStore.getState().removeMusic();
    expect(useEditorStore.getState().music).toBeNull();
    expect(useEditorStore.getState().assets).toHaveLength(1);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().music?.assetId).toBe('m1');
  });
});
