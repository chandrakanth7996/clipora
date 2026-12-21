import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ChevronDownIcon, PlusIcon, ScissorsIcon, TrashIcon, TypeIcon } from '@/components/common/icons';
import { ClipBlock } from '@/components/timeline/ClipBlock';
import { TextLane } from '@/components/timeline/TextLane';
import { useEditorStore } from '@/store/editorStore';
import {
  clamp,
  clipDuration,
  clipIndexAtTime,
  clipStarts,
  projectDuration,
  transitionAfter,
} from '@/types/project';
import { formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

const TICKS = [0, 12.5, 25, 37.5, 50, 62.5, 75, 87.5, 100];

function rulerLabel(time: number, step: number): string {
  if (step >= 1) return formatTimecode(time);
  return `${formatTimecode(time)}.${Math.round((time % 1) * 10)}`;
}

function tickStep(total: number): number {
  const options = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  return options.find((step) => total / step <= 8) ?? 900;
}

interface DragState {
  mode: 'move' | 'in' | 'out';
  clipId: string;
  fromIndex: number;
  startX: number;
  startIn: number;
  startOut: number;
  pps: number;
}

function TimelineClock({ total }: { total: number }) {
  const playhead = useEditorStore((s) => s.playhead);
  return (
    <span className="tnum font-mono text-[11px] text-ink-2">
      {formatTimecode(playhead)}
      <span className="text-ink-3/60"> / {formatTimecode(total)}</span>
    </span>
  );
}

function PlayheadLine({ total }: { total: number }) {
  const playhead = useEditorStore((s) => s.playhead);
  const left = total > 0 ? clamp((playhead / total) * 100, 0, 100) : 0;

  return (
    <div
      className="pointer-events-none absolute inset-y-0 z-20 w-px bg-accent"
      style={{ left: `${left}%` }}
    >
      <div className="absolute -left-[5px] -top-px h-2.5 w-2.5 rounded-full bg-accent shadow-[0_0_0_2px_rgba(255,255,255,0.9)]" />
    </div>
  );
}

function SplitButton({ total }: { total: number }) {
  const playhead = useEditorStore((s) => s.playhead);
  const splitClipAt = useEditorStore((s) => s.splitClipAt);
  const canSplit = total > 0 && playhead > 0.1 && playhead < total - 0.1;

  return (
    <button
      type="button"
      onClick={() => splitClipAt(playhead)}
      disabled={!canSplit}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition-colors duration-150',
        canSplit
          ? 'text-ink-2 hover:bg-surface-2 hover:text-ink'
          : 'cursor-not-allowed text-ink-3/40',
      )}
    >
      <ScissorsIcon width={13} height={13} />
      Split at playhead
    </button>
  );
}

interface TimelineProps {
  height: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function Timeline({ height, collapsed, onToggleCollapsed }: TimelineProps) {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const appendClip = useEditorStore((s) => s.appendClip);
  const addOverlay = useEditorStore((s) => s.addOverlay);
  const transitions = useEditorStore((s) => s.transitions);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);

  const total = projectDuration(clips, transitions);
  const starts = clipStarts(clips, transitions);
  const step = tickStep(Math.max(total, 1));

  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const timeAt = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || total <= 0) return 0;
    return clamp(((clientX - rect.left) / rect.width) * total, 0, total);
  };

  useEffect(() => {
    if (!drag) return;

    const onMove = (event: PointerEvent) => {
      const state = useEditorStore.getState();
      const delta = (event.clientX - drag.startX) / drag.pps;

      if (drag.mode === 'in') {
        state.trimClip(drag.clipId, drag.startIn + delta, drag.startOut);
        return;
      }
      if (drag.mode === 'out') {
        state.trimClip(drag.clipId, drag.startIn, drag.startOut + delta);
        return;
      }

      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const list = state.clips;
      const totalNow = projectDuration(list, state.transitions);
      const time = clamp(((event.clientX - rect.left) / rect.width) * totalNow, 0, totalNow);
      setDropIndex(clipIndexAtTime(list, time, state.transitions));
    };

    const onUp = () => {
      if (drag.mode === 'move' && dropIndex !== null && dropIndex !== drag.fromIndex) {
        useEditorStore.getState().moveClip(drag.fromIndex, dropIndex);
      }
      setDrag(null);
      setDropIndex(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag, dropIndex]);

  const beginDrag = (
    event: ReactPointerEvent<HTMLElement>,
    clipId: string,
    mode: DragState['mode'],
  ) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || total <= 0) return;
    const clip = clips.find((item) => item.id === clipId);
    if (!clip) return;

    event.preventDefault();
    event.stopPropagation();
    selectClip(clipId);
    setDrag({
      mode,
      clipId,
      fromIndex: clips.findIndex((item) => item.id === clipId),
      startX: event.clientX,
      startIn: clip.sourceInSec,
      startOut: clip.sourceOutSec,
      pps: rect.width / total,
    });
  };

  const ticks: number[] = [];
  for (let time = 0; time <= total + 0.001; time += step) ticks.push(time);

  return (
    <section
      style={{ height }}
      className="flex shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface-1 shadow-[var(--shadow-panel)]"
    >
      <div className="flex h-10 shrink-0 items-center gap-2 px-3.5">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3">Timeline</h2>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] font-medium text-ink-3">
          {clips.length} {clips.length === 1 ? 'clip' : 'clips'}
        </span>

        <div className="ml-auto flex items-center gap-3">
          <TimelineClock total={total} />
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand the timeline' : 'Collapse the timeline'}
            title={collapsed ? 'Expand' : 'Collapse'}
            className="grid h-7 w-7 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ChevronDownIcon
              width={14}
              height={14}
              className={cn('transition-transform duration-200', collapsed && 'rotate-180')}
            />
          </button>
        </div>
      </div>

      {!collapsed ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            data-testid="timeline-ruler"
            className="relative h-6 shrink-0 cursor-pointer border-y border-line bg-surface-2/50"
            onPointerDown={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const ratio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
              useEditorStore.getState().setPlayhead(ratio * total);
            }}
          >
            {ticks.map((time) => (
              <span
                key={time}
                className="absolute top-0 h-full border-l border-line/80"
                style={{ left: `${(time / Math.max(total, 0.001)) * 100}%` }}
              >
                <span className="tnum ml-1 font-mono text-[9.5px] leading-6 text-ink-3/80">
                  {rulerLabel(time, step)}
                </span>
              </span>
            ))}
            {TICKS.slice(1, -1).map((percent) => (
              <span
                key={percent}
                className="absolute bottom-0 h-1 border-l border-line/50"
                style={{ left: `${percent}%` }}
              />
            ))}
          </div>

          <div className="min-h-0 flex-1 px-2.5 py-1.5">
            <div
              data-testid="timeline-track"
              ref={trackRef}
              className="relative h-full rounded-xl border border-line/70 bg-surface-2/40"
              onPointerDown={(event) => {
                if (event.target === event.currentTarget) {
                  useEditorStore.getState().setPlayhead(timeAt(event.clientX));
                }
              }}
            >
              {clips.length === 0 ? (
                <div className="pointer-events-none absolute inset-0 grid place-items-center">
                  <p className="text-[11.5px] text-ink-3/70">
                    Import a video to place a clip here.
                  </p>
                </div>
              ) : null}

              {clips.map((clip, index) => (
                <ClipBlock
                  key={clip.id}
                  clip={clip}
                  asset={assets.find((asset) => asset.id === clip.assetId)}
                  leftPercent={(starts[index] / Math.max(total, 0.001)) * 100}
                  widthPercent={(clipDuration(clip) / Math.max(total, 0.001)) * 100}
                  selected={clip.id === selectedClipId}
                  dragging={drag?.mode === 'move' && drag.clipId === clip.id}
                  onSelect={() => selectClip(clip.id)}
                  onBodyPointerDown={(event) => beginDrag(event, clip.id, 'move')}
                  onTrimStartPointerDown={(event) => beginDrag(event, clip.id, 'in')}
                  onTrimEndPointerDown={(event) => beginDrag(event, clip.id, 'out')}
                />
              ))}

              {clips.slice(0, -1).map((clip, index) => {
                const overlap = transitionAfter(transitions, clip.id);
                if (overlap <= 0 || total <= 0) return null;
                const boundary = ((starts[index + 1] + overlap / 2) / total) * 100;
                return (
                  <span
                    key={`transition-${clip.id}`}
                    data-transition-marker={clip.id}
                    title={`Transition · ${overlap.toFixed(1)}s`}
                    className="pointer-events-none absolute inset-y-1.5 z-10 w-[3px] -translate-x-1/2 rounded-full bg-gradient-to-b from-accent to-indigo"
                    style={{ left: `${boundary}%` }}
                  />
                );
              })}

              <PlayheadLine total={total} />
            </div>
          </div>

          <TextLane total={total} />

          <div className="flex h-9 shrink-0 items-center gap-1 border-t border-line px-2.5">
            <SplitButton total={total} />
            <button
              type="button"
              onClick={() => selectedClipId && removeClip(selectedClipId)}
              disabled={!selectedClipId}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition-colors duration-150',
                selectedClipId
                  ? 'text-ink-2 hover:bg-surface-2 hover:text-bad'
                  : 'cursor-not-allowed text-ink-3/40',
              )}
            >
              <TrashIcon width={13} height={13} />
              Delete clip
            </button>
            <button
              type="button"
              onClick={() => selectedAssetId && appendClip(selectedAssetId)}
              disabled={!selectedAssetId}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition-colors duration-150',
                selectedAssetId
                  ? 'text-ink-2 hover:bg-surface-2 hover:text-ink'
                  : 'cursor-not-allowed text-ink-3/40',
              )}
            >
              <PlusIcon width={13} height={13} />
              Add selected media
            </button>
            <button
              type="button"
              onClick={addOverlay}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-accent"
            >
              <TypeIcon width={13} height={13} />
              + Text
            </button>

            <span className="ml-auto hidden text-[10.5px] text-ink-3/70 min-[1320px]:block">
              Drag a clip to reorder · drag its edges to trim
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
