import { useEffect, useRef } from 'react';
import { useEditorStore } from '@/store/editorStore';
import { musicLevelAt, projectDuration } from '@/types/project';

interface MusicPlayerProps {
  playing: boolean;
}

/**
 * Keeps the music in step with the timeline. The video element is the master
 * clock; this follows it and corrects drift, rather than driving anything.
 */
export function MusicPlayer({ playing }: MusicPlayerProps) {
  const music = useEditorStore((s) => s.music);
  const assets = useEditorStore((s) => s.assets);
  const total = useEditorStore((s) => projectDuration(s.clips));

  const audioRef = useRef<HTMLAudioElement>(null);
  const asset = music ? (assets.find((item) => item.id === music.assetId) ?? null) : null;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      void audio.play().catch(() => undefined);
    } else {
      audio.pause();
    }
  }, [playing, asset]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !music) return;

    const sync = () => {
      const { playhead } = useEditorStore.getState();
      const length = asset?.durationSec ?? 0;
      const expected = Math.max(0, playhead - music.startTime);
      const target = length > 0 ? expected % length : expected;

      if (Math.abs(audio.currentTime - target) > 0.25) {
        audio.currentTime = target;
      }
      audio.volume = Math.min(1, Math.max(0, musicLevelAt(music, playhead, total)));
    };

    const unsubscribe = useEditorStore.subscribe(sync);
    sync();
    return unsubscribe;
  }, [asset, music, total]);

  if (!asset) return null;

  return (
    <audio
      ref={audioRef}
      src={asset.objectUrl}
      loop
      preload="auto"
      data-testid="music-audio"
      className="hidden"
    />
  );
}
