import { useCallback, useEffect, useRef, useState } from 'react';
import { FilmIcon } from '@/components/common/icons';
import { TransportBar } from '@/components/preview/TransportBar';
import { useEditorStore } from '@/store/editorStore';
import { ASPECT_RATIOS } from '@/types/project';
import { cn } from '@/utils/cn';

export function PreviewStage() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);
  const assets = useEditorStore((s) => s.assets);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);

  const asset = assets.find((item) => item.id === selectedAssetId) ?? null;
  const active =
    ASPECT_RATIOS.find((ratio) => ratio.value === aspectRatio) ?? ASPECT_RATIOS[0];

  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);

  const assetId = asset?.id ?? null;

  useEffect(() => {
    setPlaying(false);
    setTime(0);
    setDuration(asset?.durationSec ?? 0);
    setMuted(false);
  }, [assetId, asset?.durationSec]);

  const toggle = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().catch(() => setPlaying(false));
    } else {
      video.pause();
    }
  }, []);

  const seek = useCallback((seconds: number) => {
    const video = videoRef.current;
    if (video) video.currentTime = seconds;
    setTime(seconds);
  }, []);

  // Smooth playhead while playing.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      const video = videoRef.current;
      if (video) setTime(video.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  // Space toggles playback, except while typing.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      toggle();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle]);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line bg-surface-1 px-3">
        <span className="mr-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
          Canvas
        </span>
        {ASPECT_RATIOS.map((ratio) => (
          <button
            key={ratio.value}
            type="button"
            onClick={() => setAspectRatio(ratio.value)}
            title={ratio.hint}
            aria-pressed={ratio.value === aspectRatio}
            className={cn(
              'rounded px-2 py-1 text-[11px] font-medium transition-colors',
              ratio.value === aspectRatio
                ? 'bg-accent text-white'
                : 'text-neutral-400 hover:bg-surface-2 hover:text-neutral-200',
            )}
          >
            {ratio.label}
          </button>
        ))}
      </div>

      <div
        className="grid min-h-0 flex-1 place-items-center overflow-hidden bg-surface-0 p-6"
        style={{ containerType: 'size' }}
      >
        <div
          data-testid="preview-frame"
          className="relative grid place-items-center overflow-hidden rounded-lg border border-line bg-black shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)]"
          style={{
            width: `min(100cqw, calc(100cqh * ${active.ratio}))`,
            height: `min(100cqh, calc(100cqw / ${active.ratio}))`,
          }}
        >
          {asset ? (
            <video
              key={asset.id}
              ref={videoRef}
              src={asset.objectUrl}
              className="absolute inset-0 h-full w-full cursor-pointer object-contain"
              playsInline
              muted={muted}
              onClick={toggle}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onLoadedMetadata={(event) => {
                const value = event.currentTarget.duration;
                if (Number.isFinite(value) && value > 0) setDuration(value);
              }}
              onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 px-6 text-center">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-neutral-600">
                <FilmIcon width={18} height={18} />
              </span>
              <p className="text-sm font-medium text-neutral-300">
                Nothing on the canvas
              </p>
              <p className="max-w-[15rem] text-xs leading-relaxed text-neutral-500">
                Import a video and it plays here, inside your export shape.
              </p>
            </div>
          )}
        </div>
      </div>

      <TransportBar
        playing={playing}
        time={time}
        duration={duration}
        muted={muted}
        disabled={!asset}
        onToggle={toggle}
        onSeek={seek}
        onToggleMute={() => setMuted((value) => !value)}
      />
    </section>
  );
}
