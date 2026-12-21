import { useEffect } from 'react';
import { FilmIcon } from '@/components/common/icons';
import { TransportBar } from '@/components/preview/TransportBar';
import { useTimelinePlayback } from '@/features/timeline/useTimelinePlayback';
import { useEditorStore } from '@/store/editorStore';
import { ASPECT_RATIOS, projectDuration } from '@/types/project';
import { cn } from '@/utils/cn';

export function PreviewStage() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);
  const clips = useEditorStore((s) => s.clips);

  const { videoRef, playing, muted, setMuted, toggle, seek } = useTimelinePlayback();

  const total = projectDuration(clips);
  const hasClips = clips.length > 0;
  const active =
    ASPECT_RATIOS.find((ratio) => ratio.value === aspectRatio) ?? ASPECT_RATIOS[0];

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
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full cursor-pointer object-contain"
            playsInline
            muted={muted}
            onClick={toggle}
          />

          {!hasClips ? (
            <div className="relative flex flex-col items-center gap-2 px-6 text-center">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-neutral-600">
                <FilmIcon width={18} height={18} />
              </span>
              <p className="text-sm font-medium text-neutral-300">
                Nothing on the canvas
              </p>
              <p className="max-w-[16rem] text-xs leading-relaxed text-neutral-500">
                Import a video and it lands on the timeline, ready to trim.
              </p>
            </div>
          ) : null}
        </div>
      </div>

      <TransportBar
        playing={playing}
        muted={muted}
        total={total}
        disabled={!hasClips}
        onToggle={toggle}
        onSeek={seek}
        onToggleMute={() => setMuted((value) => !value)}
      />
    </section>
  );
}
