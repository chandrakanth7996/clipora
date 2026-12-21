import { useEffect } from 'react';
import { FilmIcon } from '@/components/common/icons';
import { MusicPlayer } from '@/components/preview/MusicPlayer';
import { TextCanvas } from '@/components/preview/TextCanvas';
import { TransportBar } from '@/components/preview/TransportBar';
import { useTimelinePlayback } from '@/features/timeline/useTimelinePlayback';
import { useEditorStore } from '@/store/editorStore';
import { ASPECT_RATIOS, projectDuration } from '@/types/project';
import { cn } from '@/utils/cn';

export function PreviewStage() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);
  const clips = useEditorStore((s) => s.clips);
  const transitions = useEditorStore((s) => s.transitions);

  const { videoARef, videoBRef, playing, muted, setMuted, toggle, seek } =
    useTimelinePlayback();

  const total = projectDuration(clips, transitions);
  const hasClips = clips.length > 0;
  const active =
    ASPECT_RATIOS.find((ratio) => ratio.value === aspectRatio) ?? ASPECT_RATIOS[0];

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
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl bg-black ring-1 ring-line">
      <div
        className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-[radial-gradient(120%_100%_at_50%_0%,#101017_0%,#000000_75%)] p-2"
        style={{ containerType: 'size' }}
      >
        <div
          data-testid="preview-frame"
          className="relative overflow-hidden rounded-lg bg-black ring-1 ring-white/10 shadow-[0_30px_90px_-40px_rgba(0,0,0,1)]"
          style={{
            width: `min(100cqw, calc(100cqh * ${active.ratio}))`,
            height: `min(100cqh, calc(100cqw / ${active.ratio}))`,
          }}
        >
          {/* Two elements: one plays the timeline, the other fades in during a transition. */}
          <video
            ref={videoARef}
            data-testid="preview-video-a"
            className="absolute inset-0 h-full w-full object-contain"
            style={{ opacity: 1 }}
            playsInline
            muted={muted}
          />
          <video
            ref={videoBRef}
            data-testid="preview-video-b"
            className="absolute inset-0 h-full w-full object-contain"
            style={{ opacity: 0 }}
            playsInline
            muted={muted}
          />
          <button
            type="button"
            onClick={toggle}
            aria-label="Toggle playback on the canvas"
            className="absolute inset-0 cursor-pointer bg-transparent"
          />

          <TextCanvas />

          {!hasClips ? (
            <div className="relative flex flex-col items-center gap-2 px-6 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.06] text-ink-3 ring-1 ring-white/10">
                <FilmIcon width={18} height={18} />
              </span>
              <p className="text-[13px] font-medium text-ink-2">
                Nothing on the canvas
              </p>
              <p className="max-w-[16rem] text-[11px] leading-relaxed text-ink-3">
                Import a video and it lands on the timeline, ready to trim.
              </p>
            </div>
          ) : null}
        </div>

        {/* Aspect ratio, floating over the stage */}
        <div className="absolute right-2 top-2 flex items-center gap-0.5 rounded-full border border-line bg-black/55 p-0.5 backdrop-blur-md">
          {ASPECT_RATIOS.map((ratio) => (
            <button
              key={ratio.value}
              type="button"
              onClick={() => setAspectRatio(ratio.value)}
              title={ratio.hint}
              aria-pressed={ratio.value === aspectRatio}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors',
                ratio.value === aspectRatio
                  ? 'bg-white/90 text-black'
                  : 'text-ink-3 hover:bg-white/10 hover:text-ink',
              )}
            >
              {ratio.label}
            </button>
          ))}
        </div>

        {/* Transport, floating under the frame */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center px-2">
          <div className="pointer-events-auto w-full max-w-[540px]">
              <MusicPlayer playing={playing} />

      <TransportBar
              playing={playing}
              muted={muted}
              total={total}
              disabled={!hasClips}
              onToggle={toggle}
              onSeek={seek}
              onToggleMute={() => setMuted((value) => !value)}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
