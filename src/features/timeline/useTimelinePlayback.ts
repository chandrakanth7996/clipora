import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clipIndexAtTime,
  clipStarts,
  clipVolume,
  lookFor,
  projectDuration,
  transitionAfter,
  type Clip,
} from '@/types/project';
import { useEditorStore } from '@/store/editorStore';

const END_TOLERANCE = 0.05;
const LOAD_TIMEOUT_MS = 3_000;

type Slot = 'a' | 'b';

function overlapBetween(clips: Clip[], transitions: Parameters<typeof transitionAfter>[0], index: number): number {
  const current = clips[index];
  const next = clips[index + 1];
  if (!current || !next) return 0;
  const duration = current.sourceOutSec - current.sourceInSec;
  const nextDuration = next.sourceOutSec - next.sourceInSec;
  return Math.min(
    transitionAfter(transitions, current.id),
    duration / 2,
    nextDuration / 2,
  );
}

/**
 * Plays the edited sequence with two <video> elements.
 *
 * One element is the master clock. When a boundary has a transition, the next
 * clip is loaded into the spare element, played from its first frame, and the
 * two are cross-faded for exactly the overlap duration — the same overlap the
 * export produces with xfade, so the preview and the file agree.
 */
export function useTimelinePlayback() {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const transitions = useEditorStore((s) => s.transitions);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);

  const videoARef = useRef<HTMLVideoElement>(null);
  const videoBRef = useRef<HTMLVideoElement>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  const clipsRef = useRef(clips);
  clipsRef.current = clips;
  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const transitionsRef = useRef(transitions);
  transitionsRef.current = transitions;

  const indexRef = useRef(0);
  const activeRef = useRef<Slot>('a');
  const busyRef = useRef(false);
  const fadingRef = useRef(false);

  const elementFor = useCallback(
    (slot: Slot) => (slot === 'a' ? videoARef.current : videoBRef.current),
    [],
  );
  const activeElement = useCallback(() => elementFor(activeRef.current), [elementFor]);
  const spareElement = useCallback(
    () => elementFor(activeRef.current === 'a' ? 'b' : 'a'),
    [elementFor],
  );

  /** Point an element at a clip and park it at `offset` seconds into it. */
  const prepare = useCallback(
    async (element: HTMLVideoElement | null, index: number, offset: number, autoplay: boolean) => {
      const list = clipsRef.current;
      const clip = list[index];
      if (!clip || !element) return;

      const asset = assetsRef.current.find((item) => item.id === clip.assetId);
      if (!asset) return;

      if (element.dataset.assetId !== asset.id) {
        element.dataset.assetId = asset.id;
        element.src = asset.objectUrl;
        await new Promise<void>((resolve) => {
          const done = () => {
            element.removeEventListener('loadedmetadata', done);
            resolve();
          };
          element.addEventListener('loadedmetadata', done);
          window.setTimeout(done, LOAD_TIMEOUT_MS);
        });
      }

      const span = Math.max(0, clip.sourceOutSec - clip.sourceInSec);
      element.currentTime = clip.sourceInSec + Math.min(Math.max(0, offset), Math.max(0, span - 0.01));

      const look = lookFor(clip.look);
      element.style.filter = look.css === 'none' ? '' : look.css;
      element.volume = Math.min(1, Math.max(0, clipVolume(clip)));

      if (autoplay) {
        try {
          await element.play();
        } catch {
          setPlaying(false);
        }
      }
    },
    [],
  );

  const resetOpacity = useCallback(() => {
    for (const slot of ['a', 'b'] as Slot[]) {
      const element = elementFor(slot);
      if (!element) continue;
      element.style.transition = 'none';
      element.style.opacity = slot === activeRef.current ? '1' : '0';
    }
  }, [elementFor]);

  const seek = useCallback(
    (time: number) => {
      const list = clipsRef.current;
      if (list.length === 0) return;

      const total = projectDuration(list, transitionsRef.current);
      const target = Math.min(Math.max(0, time), total);
      const index = clipIndexAtTime(list, target, transitionsRef.current);
      const start = clipStarts(list, transitionsRef.current)[index] ?? 0;

      indexRef.current = index;
      fadingRef.current = false;
      setPlayhead(target);
      resetOpacity();
      busyRef.current = true;
      void prepare(activeElement(), index, target - start, false).finally(() => {
        busyRef.current = false;
      });
    },
    [activeElement, prepare, resetOpacity, setPlayhead],
  );

  const play = useCallback(async () => {
    const list = clipsRef.current;
    if (list.length === 0) return;

    const total = projectDuration(list, transitionsRef.current);
    let from = useEditorStore.getState().playhead;
    if (from >= total - END_TOLERANCE) from = 0;

    const index = clipIndexAtTime(list, from, transitionsRef.current);
    const start = clipStarts(list, transitionsRef.current)[index] ?? 0;

    indexRef.current = index;
    fadingRef.current = false;
    setPlayhead(from);
    setPlaying(true);
    resetOpacity();
    busyRef.current = true;
    await prepare(activeElement(), index, from - start, true);
    busyRef.current = false;
  }, [activeElement, prepare, resetOpacity, setPlayhead]);

  const pause = useCallback(() => {
    activeElement()?.pause();
    spareElement()?.pause();
    setPlaying(false);
  }, [activeElement, spareElement]);

  const toggle = useCallback(() => {
    if (playing) pause();
    else void play();
  }, [pause, play, playing]);

  // Frame loop: advance the playhead, cut or cross-fade at the boundary.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;

    const tick = () => {
      const video = activeElement();
      const list = clipsRef.current;
      const index = indexRef.current;
      const clip = list[index];

      if (video && clip && !busyRef.current) {
        if (video.currentTime >= clip.sourceOutSec - END_TOLERANCE) {
          const next = index + 1;

          if (next >= list.length) {
            video.pause();
            spareElement()?.pause();
            setPlaying(false);
            setPlayhead(projectDuration(list, transitionsRef.current));
            return;
          }

          const overlap = overlapBetween(list, transitionsRef.current, index);

          if (overlap > 0 && !fadingRef.current) {
            const incoming = spareElement();
            if (incoming) {
              fadingRef.current = true;
              // The next clip starts `overlap` seconds before this one ends.
              const startAt = Math.max(0, video.currentTime - (clip.sourceOutSec - overlap));
              busyRef.current = true;

              void prepare(incoming, next, startAt, true)
                .then(() => {
                  const outgoing = activeElement();
                  if (!outgoing) return;
                  incoming.style.transition = `opacity ${overlap}s linear`;
                  outgoing.style.transition = `opacity ${overlap}s linear`;
                  incoming.style.opacity = '1';
                  outgoing.style.opacity = '0';

                  window.setTimeout(() => {
                    activeRef.current = activeRef.current === 'a' ? 'b' : 'a';
                    indexRef.current = next;
                    fadingRef.current = false;
                    resetOpacity();
                  }, overlap * 1000);
                })
                .finally(() => {
                  busyRef.current = false;
                });
            }
          } else if (overlap === 0) {
            indexRef.current = next;
            busyRef.current = true;
            void prepare(video, next, 0, true).finally(() => {
              busyRef.current = false;
            });
          }
        } else {
          const start = clipStarts(list, transitionsRef.current)[index] ?? 0;
          setPlayhead(start + Math.max(0, video.currentTime - clip.sourceInSec));
        }
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, activeElement, spareElement, prepare, resetOpacity, setPlayhead]);

  // Re-park the playhead when the edit changes while paused.
  useEffect(() => {
    if (playing) return;
    const list = clipsRef.current;
    if (list.length === 0) return;
    const total = projectDuration(list, transitionsRef.current);
    const target = Math.min(useEditorStore.getState().playhead, total);
    const index = clipIndexAtTime(list, target, transitionsRef.current);
    const start = clipStarts(list, transitionsRef.current)[index] ?? 0;
    indexRef.current = index;
    void prepare(activeElement(), index, target - start, false);
  }, [clips, transitions, playing, prepare, activeElement]);

  useEffect(() => {
    const a = videoARef.current;
    const b = videoBRef.current;
    return () => {
      a?.pause();
      b?.pause();
    };
  }, []);

  return { videoARef, videoBRef, playing, muted, setMuted, play, pause, toggle, seek };
}
