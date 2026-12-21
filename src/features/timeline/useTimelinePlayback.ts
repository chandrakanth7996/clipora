import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clipIndexAtTime,
  clipStarts,
  clipVolume,
  lookFor,
  projectDuration,
} from '@/types/project';
import { useEditorStore } from '@/store/editorStore';

const END_TOLERANCE = 0.05;
const LOAD_TIMEOUT_MS = 3_000;

/**
 * Plays the edited sequence with a single <video> element.
 *
 * Timeline time is the source of truth on screen. Each frame we map it to a
 * clip and a position inside that clip's source file, so trims and reordering
 * are honoured without rendering anything.
 */
export function useTimelinePlayback() {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);

  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);

  const clipsRef = useRef(clips);
  clipsRef.current = clips;
  const assetsRef = useRef(assets);
  assetsRef.current = assets;
  const indexRef = useRef(0);
  const busyRef = useRef(false);

  /** Point the element at a clip and park it at `offset` seconds into it. */
  const loadClip = useCallback(
    async (index: number, offset: number, autoplay: boolean) => {
      const list = clipsRef.current;
      const clip = list[index];
      const video = videoRef.current;
      if (!clip || !video) return;

      const asset = assetsRef.current.find((item) => item.id === clip.assetId);
      if (!asset) return;

      busyRef.current = true;
      try {
        if (video.dataset.assetId !== asset.id) {
          video.dataset.assetId = asset.id;
          video.src = asset.objectUrl;
          await new Promise<void>((resolve) => {
            const done = () => {
              video.removeEventListener('loadedmetadata', done);
              resolve();
            };
            video.addEventListener('loadedmetadata', done);
            window.setTimeout(done, LOAD_TIMEOUT_MS);
          });
        }

        const span = Math.max(0, clip.sourceOutSec - clip.sourceInSec);
        const target = clip.sourceInSec + Math.min(Math.max(0, offset), Math.max(0, span - 0.01));
        video.currentTime = target;

        // The look and the clip volume live on the element, so they follow the
        // clip that is on screen right now.
        const look = lookFor(clip.look);
        video.style.filter = look.css === 'none' ? '' : look.css;
        video.volume = Math.min(1, Math.max(0, clipVolume(clip)));

        if (autoplay) {
          try {
            await video.play();
          } catch {
            setPlaying(false);
          }
        }
      } finally {
        busyRef.current = false;
      }
    },
    [],
  );

  const seek = useCallback(
    (time: number) => {
      const list = clipsRef.current;
      if (list.length === 0) return;

      const total = projectDuration(list);
      const target = Math.min(Math.max(0, time), total);
      const index = clipIndexAtTime(list, target);
      const start = clipStarts(list)[index] ?? 0;

      indexRef.current = index;
      setPlayhead(target);
      void loadClip(index, target - start, false);
    },
    [loadClip, setPlayhead],
  );

  const play = useCallback(async () => {
    const list = clipsRef.current;
    if (list.length === 0) return;

    const total = projectDuration(list);
    let from = useEditorStore.getState().playhead;
    if (from >= total - END_TOLERANCE) from = 0;

    const index = clipIndexAtTime(list, from);
    const start = clipStarts(list)[index] ?? 0;

    indexRef.current = index;
    setPlayhead(from);
    setPlaying(true);
    await loadClip(index, from - start, true);
  }, [loadClip, setPlayhead]);

  const pause = useCallback(() => {
    videoRef.current?.pause();
    setPlaying(false);
  }, []);

  const toggle = useCallback(() => {
    if (playing) pause();
    else void play();
  }, [pause, play, playing]);

  // Frame loop: advance the playhead, roll over into the next clip.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;

    const tick = () => {
      const video = videoRef.current;
      const list = clipsRef.current;
      const index = indexRef.current;
      const clip = list[index];

      if (video && clip && !busyRef.current) {
        if (video.currentTime >= clip.sourceOutSec - END_TOLERANCE) {
          const next = index + 1;
          if (next < list.length) {
            indexRef.current = next;
            void loadClip(next, 0, true);
          } else {
            video.pause();
            setPlaying(false);
            setPlayhead(projectDuration(list));
            return;
          }
        } else {
          const start = clipStarts(list)[index] ?? 0;
          setPlayhead(start + Math.max(0, video.currentTime - clip.sourceInSec));
        }
      }

      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, loadClip, setPlayhead]);

  // When the edit changes while paused, re-park the playhead on the new cut.
  useEffect(() => {
    if (playing) return;
    const list = clipsRef.current;
    if (list.length === 0) return;
    const total = projectDuration(list);
    const target = Math.min(useEditorStore.getState().playhead, total);
    const index = clipIndexAtTime(list, target);
    const start = clipStarts(list)[index] ?? 0;
    indexRef.current = index;
    void loadClip(index, target - start, false);
  }, [clips, playing, loadClip]);

  useEffect(() => {
    const video = videoRef.current;
    return () => {
      video?.pause();
    };
  }, []);

  return { videoRef, playing, muted, setMuted, play, pause, toggle, seek };
}
