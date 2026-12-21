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

  const { videoARef, videoBRef, playing, muted, setMuted, toggle, seek } = useTimelinePlayback();
  const total = projectDuration(clips, transitions);
  const active = ASPECT_RATIOS.find((ratio) => ratio.value === aspectRatio) ?? ASPECT_RATIOS[0];
  const hasClips = clips.length > 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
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
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface-1 shadow-[var(--shadow-panel)]">
      <div className="flex h-11 shrink-0 items-center justify-between px-3.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3">Canvas</h2>

        <div
          role="group"
          aria-label="Aspect ratio"
          className="flex items-center gap-0.5 rounded-lg bg-surface-2 p-0.5"
        >
          {ASPECT_RATIOS.map((ratio) => {
            const selected = ratio.value === aspectRatio;
            return (
              <button
                key={ratio.value}
                type="button"
                aria-pressed={selected}
                title={`${ratio.label} — ${ratio.hint}`}
                onClick={() => setAspectRatio(ratio.value)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-all duration-150',
                  selected
                    ? 'bg-surface-1 text-accent shadow-[0_1px_3px_rgba(23,24,39,0.12)]'
                    : 'text-ink-3 hover:text-ink',
                )}
              >
                {ratio.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 px-2.5">
        <div
          className="relative grid h-full w-full place-items-center overflow-hidden rounded-xl bg-stage"
          style={{ containerType: 'size' }}
        >
          <div
            data-testid="preview-frame"
            className="relative overflow-hidden rounded-lg bg-black shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
            style={{
              width: `min(100cqw, calc(100cqh * ${active.ratio}))`,
              height: `min(100cqh, calc(100cqw / ${active.ratio}))`,
            }}
          >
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
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="fade-in flex max-w-[240px] flex-col items-center gap-2 text-center">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white/70">
                    <FilmIcon width={17} height={17} />
                  </span>
                  <p className="text-[12.5px] font-medium text-white/85">Nothing on the canvas</p>
                  <p className="text-[11px] leading-relaxed text-white/45">
                    Import a video and it appears here, ready to trim.
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <MusicPlayer playing={playing} />

      <TransportBar
        playing={playing}
        muted={muted}
        total={total}
        disabled={!hasClips}
        onToggle={toggle}
        onSeek={seek}
        onToggleMute={() => setMuted(!muted)}
      />
    </section>
  );
}
