import { PanelHeader } from '@/components/common/PanelHeader';
import { MusicSection } from '@/components/properties/MusicSection';
import { useEditorStore } from '@/store/editorStore';
import {
  clipDuration,
  clipVolume,
  LOOKS,
  MAX_TRANSITION_SEC,
  MIN_TRANSITION_SEC,
  TRANSITIONS,
  TEXT_COLORS,
  TEXT_POSITIONS,
} from '@/types/project';
import { formatBytes, formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[3px]">
      <dt className="shrink-0 text-[11px] text-ink-3">{label}</dt>
      <dd className="tnum truncate font-mono text-[11px] text-ink-2">{value}</dd>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-line px-3 py-2.5 last:border-b-0">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-3">
        {title}
      </p>
      {children}
    </section>
  );
}

function ToggleButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
        active
          ? 'border-accent/60 bg-accent/20 text-ink'
          : 'border-line text-ink-3 hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}

export function PropertiesPanel() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const assets = useEditorStore((s) => s.assets);
  const clips = useEditorStore((s) => s.clips);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const overlays = useEditorStore((s) => s.overlays);
  const selectedOverlayId = useEditorStore((s) => s.selectedOverlayId);
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const updateClip = useEditorStore((s) => s.updateClip);
  const transitions = useEditorStore((s) => s.transitions);
  const addTransition = useEditorStore((s) => s.addTransition);
  const updateTransition = useEditorStore((s) => s.updateTransition);
  const removeTransition = useEditorStore((s) => s.removeTransition);
  const removeOverlay = useEditorStore((s) => s.removeOverlay);
  const playhead = useEditorStore((s) => s.playhead);

  const clip = clips.find((item) => item.id === selectedClipId) ?? null;
  const asset = clip ? (assets.find((item) => item.id === clip.assetId) ?? null) : null;
  const overlay = overlays.find((item) => item.id === selectedOverlayId) ?? null;

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-surface-1 ring-1 ring-line">
      <PanelHeader title="Properties" />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <Section title="Project">
          <dl>
            <Row label="Aspect ratio" value={aspectRatio} />
            <Row label="Media" value={String(assets.length)} />
            <Row label="Clips" value={String(clips.length)} />
          </dl>
        </Section>

        <MusicSection />

        {overlay ? (
          <Section title="Selected text">
            <textarea
              aria-label="Text content"
              value={overlay.text}
              rows={2}
              onChange={(event) => updateOverlay(overlay.id, { text: event.target.value })}
              className="w-full resize-none rounded-md border border-line bg-black/30 px-2 py-1.5 text-[12px] text-ink outline-none focus:border-accent/60"
            />

            <p className="mt-3 text-[10px] text-ink-3">Position</p>
            <div className="mt-1 grid w-fit grid-cols-3 gap-1">
              {TEXT_POSITIONS.map((position) => {
                const active =
                  Math.abs(position.x - overlay.x) < 0.02 &&
                  Math.abs(position.y - overlay.y) < 0.02;
                return (
                  <button
                    key={position.id}
                    type="button"
                    title={position.label}
                    aria-label={position.label}
                    aria-pressed={active}
                    onClick={() =>
                      updateOverlay(overlay.id, {
                        x: position.x,
                        y: position.y,
                        align: position.align,
                      })
                    }
                    className={cn(
                      'h-5 w-7 rounded border transition-colors',
                      active
                        ? 'border-accent bg-accent/30'
                        : 'border-line bg-surface-2 hover:border-line-strong',
                    )}
                  />
                );
              })}
            </div>

            <label className="mt-3 block text-[10px] text-ink-3">
              Size
              <input
                type="range"
                aria-label="Text size"
                min={0.03}
                max={0.16}
                step={0.005}
                value={overlay.sizePct}
                onChange={(event) =>
                  updateOverlay(overlay.id, { sizePct: Number(event.target.value) })
                }
                className="seek mt-1 w-full"
                style={{ '--progress': `${((overlay.sizePct - 0.03) / 0.13) * 100}%` } as React.CSSProperties}
              />
            </label>

            <div className="mt-3 flex items-center gap-1.5">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={color}
                  aria-label={`Colour ${color}`}
                  aria-pressed={overlay.color === color}
                  onClick={() => updateOverlay(overlay.id, { color })}
                  style={{ backgroundColor: color }}
                  className={cn(
                    'h-5 w-5 rounded-full ring-1 transition-transform',
                    overlay.color === color
                      ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface-1'
                      : 'ring-white/20 hover:scale-110',
                  )}
                />
              ))}
            </div>

            <div className="mt-3 flex gap-1">
              <ToggleButton
                label="Bold"
                active={overlay.weight === 'bold'}
                onClick={() =>
                  updateOverlay(overlay.id, {
                    weight: overlay.weight === 'bold' ? 'normal' : 'bold',
                  })
                }
              />
              <ToggleButton
                label="Backing"
                active={overlay.background}
                onClick={() => updateOverlay(overlay.id, { background: !overlay.background })}
              />
            </div>

            <dl className="mt-3">
              <Row label="Starts" value={formatTimecode(overlay.startTime)} />
              <Row label="Ends" value={formatTimecode(overlay.endTime)} />
            </dl>
            <div className="mt-1 flex gap-1">
              <ToggleButton
                label="Start here"
                active={false}
                onClick={() =>
                  updateOverlay(overlay.id, {
                    startTime: Math.min(playhead, overlay.endTime - 0.2),
                  })
                }
              />
              <ToggleButton
                label="End here"
                active={false}
                onClick={() =>
                  updateOverlay(overlay.id, {
                    endTime: Math.max(playhead, overlay.startTime + 0.2),
                  })
                }
              />
            </div>

            <button
              type="button"
              onClick={() => removeOverlay(overlay.id)}
              className="mt-3 w-full rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink-3 transition-colors hover:border-bad/40 hover:text-bad"
            >
              Delete text
            </button>

            <p className="mt-2 text-[10px] leading-relaxed text-ink-3/80">
              Drag the text on the canvas to move it.
            </p>
          </Section>
        ) : clip && asset ? (
          <Section title="Selected clip">
            <div className="overflow-hidden rounded-lg bg-black ring-1 ring-white/[0.06]">
              {asset.posterUrl ? (
                <img
                  src={asset.posterUrl}
                  alt=""
                  className="max-h-24 w-full bg-black object-contain"
                />
              ) : (
                <div className="aspect-video w-full" />
              )}
            </div>
            <p className="mt-2 truncate text-[11.5px] font-medium text-ink">
              {asset.name}
            </p>
            <dl className="mt-1">
              <Row label="In" value={formatTimecode(clip.sourceInSec)} />
              <Row label="Out" value={formatTimecode(clip.sourceOutSec)} />
              <Row label="Length" value={formatTimecode(clipDuration(clip))} />
              <Row label="Source" value={`${asset.width} × ${asset.height}`} />
              <Row label="File size" value={formatBytes(asset.sizeBytes)} />
            </dl>
            <p className="mt-3 text-[10px] text-ink-3">Look</p>
            <div className="mt-1 flex flex-wrap gap-1">
              {LOOKS.map((look) => {
                const active = (clip.look ?? 'none') === look.id;
                return (
                  <button
                    key={look.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateClip(clip.id, { look: look.id })}
                    className={cn(
                      'rounded-md border px-2 py-1 text-[10px] font-medium transition-colors',
                      active
                        ? 'border-accent/60 bg-accent/20 text-ink'
                        : 'border-line text-ink-3 hover:text-ink',
                    )}
                  >
                    {look.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-[9px] leading-relaxed text-ink-3/70">
              Colour is approximated in the preview; the export applies the full
              filter.
            </p>

            {asset.hasAudio ? (
              <label className="mt-3 block text-[10px] text-ink-3">
                <span className="flex justify-between">
                  <span>Clip volume</span>
                  <span className="tnum font-mono text-ink-2">
                    {Math.round(clipVolume(clip) * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  aria-label="Clip volume"
                  min={0}
                  max={1}
                  step={0.01}
                  value={clipVolume(clip)}
                  onChange={(event) =>
                    updateClip(clip.id, { volume: Number(event.target.value) })
                  }
                  className="seek mt-1 w-full"
                  style={{ '--progress': `${clipVolume(clip) * 100}%` } as React.CSSProperties}
                />
              </label>
            ) : null}

            {(() => {
              const clipIndex = clips.findIndex((item) => item.id === clip.id);
              const isLast = clipIndex === clips.length - 1;
              const transition = transitions.find((item) => item.afterClipId === clip.id);
              const limit = Math.min(
                MAX_TRANSITION_SEC,
                Math.min(clipDuration(clip), clipDuration(clips[clipIndex + 1] ?? clip)) / 2,
              );

              if (isLast) {
                return (
                  <p className="mt-3 text-[10px] leading-relaxed text-ink-3/70">
                    Add a clip after this one to put a transition here.
                  </p>
                );
              }

              return (
                <>
                  <p className="mt-3 text-[10px] text-ink-3">Transition to next clip</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <button
                      type="button"
                      data-testid="transition-cut"
                      aria-pressed={!transition}
                      onClick={() => removeTransition(clip.id)}
                      className={cn(
                        'rounded-md border px-2 py-1 text-[10px] font-medium transition-colors',
                        !transition
                          ? 'border-accent/60 bg-accent/20 text-ink'
                          : 'border-line text-ink-3 hover:text-ink',
                      )}
                    >
                      Cut
                    </button>
                    {TRANSITIONS.map((option) => (
                      <button
                        key={option.id}
                        type="button"
                        data-testid={`transition-${option.id}`}
                        aria-pressed={transition?.type === option.id}
                        onClick={() => addTransition(clip.id, option.id)}
                        className={cn(
                          'rounded-md border px-2 py-1 text-[10px] font-medium transition-colors',
                          transition?.type === option.id
                            ? 'border-accent/60 bg-accent/20 text-ink'
                            : 'border-line text-ink-3 hover:text-ink',
                        )}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>

                  {transition ? (
                    <label className="mt-2 block text-[10px] text-ink-3">
                      <span className="flex justify-between">
                        <span>Duration</span>
                        <span className="tnum font-mono text-ink-2">
                          {transition.durationSec.toFixed(1)}s
                        </span>
                      </span>
                      <input
                        type="range"
                        aria-label="Transition duration"
                        min={MIN_TRANSITION_SEC}
                        max={Math.max(MIN_TRANSITION_SEC, limit)}
                        step={0.1}
                        value={Math.min(transition.durationSec, limit)}
                        onChange={(event) =>
                          updateTransition(clip.id, {
                            durationSec: Number(event.target.value),
                          })
                        }
                        className="seek mt-1 w-full"
                        style={{
                          '--progress': `${
                            ((Math.min(transition.durationSec, limit) - MIN_TRANSITION_SEC) /
                              Math.max(0.1, limit - MIN_TRANSITION_SEC)) *
                            100
                          }%`,
                        } as React.CSSProperties}
                      />
                    </label>
                  ) : null}

                  <p className="mt-1 text-[9px] leading-relaxed text-ink-3/70">
                    The clips overlap by this much, so the project gets shorter.
                  </p>
                </>
              );
            })()}

            <p className="mt-2 text-[10px] leading-relaxed text-ink-3/80">
              Drag the clip edges on the timeline to trim, or its body to reorder.
            </p>
          </Section>
        ) : (
          <div className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
            <p className="text-[12px] font-medium text-ink-2">No clip selected</p>
            <p className="text-[11px] leading-relaxed text-ink-3">
              Select a clip on the timeline to see its in point, out point and
              length.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
