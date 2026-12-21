import { PanelHeader } from '@/components/common/PanelHeader';
import { MusicSection } from '@/components/properties/MusicSection';
import { Slider } from '@/components/properties/Slider';
import { useEditorStore } from '@/store/editorStore';
import {
  clipDuration,
  clipVolume,
  LOOKS,
  MAX_TRANSITION_SEC,
  MIN_TRANSITION_SEC,
  projectDuration,
  TEXT_COLORS,
  TEXT_POSITIONS,
  TRANSITIONS,
} from '@/types/project';
import { formatBytes, formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between py-[3px]">
      <dt className="text-[11.5px] text-ink-3">{label}</dt>
      <dd className="tnum font-mono text-[11.5px] font-medium text-ink">{value}</dd>
    </div>
  );
}

function SectionLabel({ children }: { children: string }) {
  return (
    <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">
      {children}
    </h3>
  );
}

function Chip({
  label,
  active,
  onClick,
  testId,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'rounded-lg border px-2 py-1 text-[11px] font-medium transition-all duration-150',
        active
          ? 'border-accent/50 bg-accent-soft text-accent'
          : 'border-line text-ink-3 hover:border-line-strong hover:text-ink',
      )}
    >
      {label}
    </button>
  );
}

export function PropertiesPanel() {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const transitions = useEditorStore((s) => s.transitions);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const overlays = useEditorStore((s) => s.overlays);
  const selectedOverlayId = useEditorStore((s) => s.selectedOverlayId);
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const removeOverlay = useEditorStore((s) => s.removeOverlay);
  const updateClip = useEditorStore((s) => s.updateClip);
  const addTransition = useEditorStore((s) => s.addTransition);
  const updateTransition = useEditorStore((s) => s.updateTransition);
  const removeTransition = useEditorStore((s) => s.removeTransition);
  const playhead = useEditorStore((s) => s.playhead);

  const clip = clips.find((item) => item.id === selectedClipId) ?? null;
  const asset = clip ? (assets.find((item) => item.id === clip.assetId) ?? null) : null;
  const overlay = overlays.find((item) => item.id === selectedOverlayId) ?? null;
  const total = projectDuration(clips, transitions);

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface-1 shadow-[var(--shadow-panel)]">
      <PanelHeader title="Properties" />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <section className="px-3.5 pb-3">
          <SectionLabel>Project</SectionLabel>
          <dl>
            <Row label="Aspect ratio" value={aspectRatio} />
            <Row label="Media" value={String(assets.length)} />
            <Row label="Clips" value={String(clips.length)} />
            <Row label="Duration" value={formatTimecode(total)} />
          </dl>
        </section>

        <MusicSection />

        {overlay ? (
          <section className="border-t border-line px-3.5 py-3">
            <SectionLabel>Selected text</SectionLabel>

            <textarea
              aria-label="Text content"
              value={overlay.text}
              rows={2}
              onChange={(event) => updateOverlay(overlay.id, { text: event.target.value })}
              className="w-full resize-none rounded-xl border border-line bg-surface-2/60 px-2.5 py-2 text-[12px] text-ink outline-none transition-colors focus:border-accent/60 focus:bg-white"
            />

            <p className="mt-3 mb-1 text-[11px] text-ink-3">Position</p>
            <div className="grid w-fit grid-cols-3 gap-1">
              {TEXT_POSITIONS.map((position) => {
                const active =
                  Math.abs(position.x - overlay.x) < 0.02 && Math.abs(position.y - overlay.y) < 0.02;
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
                      'h-6 w-8 rounded-md border transition-all duration-150',
                      active
                        ? 'border-accent bg-accent/25 shadow-[0_0_0_2px_rgba(115,87,246,0.12)]'
                        : 'border-line bg-surface-2 hover:border-line-strong',
                    )}
                  />
                );
              })}
            </div>

            <Slider
              label="Size"
              value={overlay.sizePct}
              min={0.03}
              max={0.16}
              step={0.005}
              display={`${Math.round(overlay.sizePct * 100)}%`}
              onChange={(sizePct) => updateOverlay(overlay.id, { sizePct })}
            />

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
                    'h-6 w-6 rounded-full ring-1 transition-transform duration-150',
                    overlay.color === color
                      ? 'ring-2 ring-accent ring-offset-2 ring-offset-white'
                      : 'ring-black/10 hover:scale-110',
                  )}
                />
              ))}
            </div>

            <div className="mt-3 flex gap-1.5">
              <Chip
                label="Bold"
                active={overlay.weight === 'bold'}
                onClick={() =>
                  updateOverlay(overlay.id, {
                    weight: overlay.weight === 'bold' ? 'normal' : 'bold',
                  })
                }
              />
              <Chip
                label="Backing"
                active={overlay.background}
                onClick={() => updateOverlay(overlay.id, { background: !overlay.background })}
              />
            </div>

            <dl className="mt-3">
              <Row label="Starts" value={formatTimecode(overlay.startTime)} />
              <Row label="Ends" value={formatTimecode(overlay.endTime)} />
            </dl>
            <div className="mt-1 flex gap-1.5">
              <Chip
                label="Start here"
                active={false}
                onClick={() =>
                  updateOverlay(overlay.id, {
                    startTime: Math.min(playhead, overlay.endTime - 0.2),
                  })
                }
              />
              <Chip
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
              className="mt-3 w-full rounded-lg border border-line px-2 py-1.5 text-[11.5px] font-medium text-ink-3 transition-colors hover:border-bad/40 hover:bg-bad/[0.06] hover:text-bad"
            >
              Delete text
            </button>

            <p className="mt-2 text-[10.5px] leading-relaxed text-ink-3/80">
              Drag the text on the canvas to move it.
            </p>
          </section>
        ) : clip && asset ? (
          <section className="border-t border-line px-3.5 py-3">
            <SectionLabel>Selected clip</SectionLabel>

            <div className="mb-2.5 flex items-center gap-2.5 rounded-xl border border-line bg-surface-2/70 p-2">
              <span className="relative h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-stage">
                {asset.posterUrl ? (
                  <img src={asset.posterUrl} alt="" className="h-full w-full object-contain" />
                ) : null}
              </span>
              <p className="min-w-0 flex-1 truncate text-[12px] font-medium text-ink">{asset.name}</p>
            </div>

            <dl>
              <Row label="In" value={formatTimecode(clip.sourceInSec)} />
              <Row label="Out" value={formatTimecode(clip.sourceOutSec)} />
              <Row label="Length" value={formatTimecode(clipDuration(clip))} />
              <Row label="Source" value={`${asset.width} × ${asset.height}`} />
              <Row label="File size" value={formatBytes(asset.sizeBytes)} />
            </dl>

            <p className="mt-3 mb-1.5 text-[11px] text-ink-3">Look</p>
            <div className="grid grid-cols-3 gap-1.5">
              {LOOKS.map((look) => {
                const active = (clip.look ?? 'none') === look.id;
                return (
                  <button
                    key={look.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updateClip(clip.id, { look: look.id })}
                    className={cn(
                      'group overflow-hidden rounded-lg border p-1 transition-all duration-150',
                      active
                        ? 'border-accent/60 bg-accent-soft shadow-[0_0_0_2px_rgba(115,87,246,0.1)]'
                        : 'border-line hover:border-line-strong',
                    )}
                  >
                    <span
                      className="block h-6 w-full rounded-[5px] bg-[linear-gradient(135deg,#f9b16e,#e8536a_45%,#5368f5)]"
                      style={{ filter: look.css === 'none' ? undefined : look.css }}
                    />
                    <span
                      className={cn(
                        'mt-1 block text-[10px] font-medium',
                        active ? 'text-accent' : 'text-ink-3',
                      )}
                    >
                      {look.label}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-ink-3/70">
              Colour is approximated in the preview; the export applies the full filter.
            </p>

            {asset.hasAudio ? (
              <Slider
                label="Clip volume"
                value={clipVolume(clip)}
                min={0}
                max={1}
                step={0.01}
                display={`${Math.round(clipVolume(clip) * 100)}%`}
                onChange={(volume) => updateClip(clip.id, { volume })}
              />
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
                  <p className="mt-3 text-[10.5px] leading-relaxed text-ink-3/70">
                    Add a clip after this one to put a transition here.
                  </p>
                );
              }

              return (
                <>
                  <p className="mt-3 mb-1.5 text-[11px] text-ink-3">Transition to next clip</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip
                      label="Cut"
                      testId="transition-cut"
                      active={!transition}
                      onClick={() => removeTransition(clip.id)}
                    />
                    {TRANSITIONS.map((option) => (
                      <Chip
                        key={option.id}
                        label={option.label}
                        testId={`transition-${option.id}`}
                        active={transition?.type === option.id}
                        onClick={() => addTransition(clip.id, option.id)}
                      />
                    ))}
                  </div>

                  {transition ? (
                    <Slider
                      label="Duration"
                      value={Math.min(transition.durationSec, limit)}
                      min={MIN_TRANSITION_SEC}
                      max={Math.max(MIN_TRANSITION_SEC, limit)}
                      step={0.1}
                      display={`${Math.min(transition.durationSec, limit).toFixed(1)}s`}
                      onChange={(durationSec) => updateTransition(clip.id, { durationSec })}
                    />
                  ) : null}

                  <p className="mt-1.5 text-[10px] leading-relaxed text-ink-3/70">
                    The clips overlap by this much, so the project gets shorter.
                  </p>
                </>
              );
            })()}

            <p className="mt-3 text-[10.5px] leading-relaxed text-ink-3/80">
              Drag the clip edges on the timeline to trim, or its body to reorder.
            </p>
          </section>
        ) : (
          <section className="border-t border-line px-3.5 py-6">
            <p className="text-center text-[11.5px] leading-relaxed text-ink-3">
              Select a clip on the timeline or some text on the canvas to edit it here.
            </p>
          </section>
        )}
      </div>
    </aside>
  );
}
