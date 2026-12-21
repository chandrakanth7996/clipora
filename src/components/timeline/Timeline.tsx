import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { ChevronIcon } from '@/components/common/icons';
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

type DragMode = 'in' | 'out' | 'move';

interface DragState {
  mode: DragMode;
  clipId: string;
  fromIndex: number;
  startX: number;
  startIn: number;
  startOut: number;
  pps: number;
}

interface TimelineProps {
  height: number;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const TICK_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300];

function tickStep(total: number): number {
  for (const step of TICK_STEPS) {
    if (total / step <= 8) return step;
  }
  return TICK_STEPS[TICK_STEPS.length - 1];
}

function TimelineClock({ total }: { total: number }) {
  const playhead = useEditorStore((s) => s.playhead);
  return (
    <span className="tnum font-mono text-[11px] text-ink-2">
      {formatTimecode(Math.min(playhead, total))}
      <span className="text-ink-3"> / {formatTimecode(total)}</span>
    </span>
  );
}

function PlayheadLine({ total }: { total: number }) {
  const playhead = useEditorStore((s) => s.playhead);
  if (total <= 0) return null;
  const left = clamp((playhead / total) * 100, 0, 100);
  return (
    <div
      className="pointer-events-none absolute inset-y-0 z-20 w-px bg-accent"
      style={{ left: `${left}%` }}
    >
      <div className="absolute -left-[4px] -top-px h-2 w-2 rotate-45 rounded-[2px] bg-accent shadow-[0_0_8px_rgba(109,94,252,0.9)]" />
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
        'rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
        canSplit
          ? 'text-ink-2 hover:bg-white/[0.06] hover:text-ink'
          : 'cursor-not-allowed text-ink-3/60',
      )}
    >
      Split at playhead
    </button>
  );
}

export function Timeline({ height, collapsed, onToggleCollapsed }: TimelineProps) {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const appendClip = useEditorStore((s) => s.appendClip);
  const addOverlay = useEditorStore((s) => s.addOverlay);
  const transitions = useEditorStore((s) => s.transitions);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);

  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const total = projectDuration(clips, transitions);
  const starts = clipStarts(clips, transitions);
  const step = tickStep(Math.max(total, 1));
  const ticks: number[] = [];
  for (let time = 0; time <= total + 0.001; time += step) ticks.push(time);

  const timeAt = (clientX: number): number => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return clamp(((clientX - rect.left) / rect.width) * total, 0, total);
  };

  const beginDrag = (
    event: ReactPointerEvent,
    clipId: string,
    mode: DragMode,
    fromIndex: number,
    startIn: number,
    startOut: number,
  ) => {
    event.stopPropagation();
    event.preventDefault();
    const rect = trackRef.current?.getBoundingClientRect();
    const pps = rect && total > 0 ? rect.width / total : 60;
    setDrag({ mode, clipId, fromIndex, startX: event.clientX, startIn, startOut, pps });
  };

  useEffect(() => {
    if (!drag) return;

    const onMove = (event: PointerEvent) => {
      const state = useEditorStore.getState();
      if (drag.mode === 'move') {
        const rect = trackRef.current?.getBoundingClientRect();
        if (!rect || rect.width === 0) return;
        const list = state.clips;
        const totalNow = projectDuration(list, state.transitions);
        const time = clamp(
          ((event.clientX - rect.left) / rect.width) * totalNow,
          0,
          totalNow,
        );
        setDropIndex(clipIndexAtTime(list, time));
        return;
      }
      const delta = (event.clientX - drag.startX) / drag.pps;
      if (drag.mode === 'in') {
        state.trimClip(drag.clipId, drag.startIn + delta, drag.startOut);
      } else {
        state.trimClip(drag.clipId, drag.startIn, drag.startOut + delta);
      }
    };

    const onUp = () => {
      const state = useEditorStore.getState();
      if (drag.mode === 'move' && dropIndex !== null) {
        state.moveClip(drag.fromIndex, dropIndex);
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

  return (
    <section
      style={{ height }}
      className="flex shrink-0 flex-col overflow-hidden rounded-xl bg-surface-1 ring-1 ring-line"
    >
      <header className="flex h-10 shrink-0 items-center gap-2 px-3">
        <h2 className="text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-3">
          Timeline
        </h2>
        <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-ink-3">
          {clips.length} {clips.length === 1 ? 'clip' : 'clips'}
        </span>

        <div className="ml-auto flex items-center gap-2">
          <TimelineClock total={total} />
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand timeline' : 'Collapse timeline'}
            title={collapsed ? 'Expand timeline' : 'Collapse timeline'}
            className="grid h-6 w-6 place-items-center rounded-md text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
          >
            <ChevronIcon
              width={13}
              height={13}
              className={cn('transition-transform', collapsed ? '' : 'rotate-180')}
            />
          </button>
        </div>
      </header>

      {collapsed ? null : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            data-testid="timeline-ruler"
            className="relative h-5 shrink-0 cursor-pointer border-y border-line bg-black/30"
            onPointerDown={(event) => {
              if (total <= 0) return;
              setPlayhead(timeAt(event.clientX));
            }}
          >
            {ticks.map((time) => (
              <div
                key={time}
                className="absolute top-0 h-full border-l border-white/[0.06]"
                style={{ left: `${total > 0 ? (time / total) * 100 : 0}%` }}
                aria-hidden="true"
              >
                <span className="tnum ml-1 font-mono text-[9px] leading-5 text-ink-3">
                  {formatTimecode(time)}
                </span>
              </div>
            ))}
          </div>

          <div
            data-testid="timeline-track"
            className="relative min-h-0 flex-1 px-2 py-1.5"
            ref={trackRef}
          >
            {clips.slice(0, -1).map((clip, index) => {
              const overlap = transitionAfter(transitions, clip.id);
              if (overlap <= 0 || total <= 0) return null;
              const boundary = ((starts[index + 1] + overlap / 2) / total) * 100;
              return (
                <span
                  key={`transition-${clip.id}`}
                  data-transition-marker={clip.id}
                  title={`Transition · ${overlap.toFixed(1)}s`}
                  className="pointer-events-none absolute inset-y-2 z-10 w-[3px] -translate-x-1/2 rounded-full bg-warn"
                  style={{ left: `${boundary}%` }}
                />
              );
            })}

            <PlayheadLine total={total} />

            {clips.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-line">
                <p className="text-[11px] text-ink-3">
                  Import a video to place a clip here.
                </p>
              </div>
            ) : (
              <div className="relative h-full">
                {clips.map((clip, index) => (
                  <ClipBlock
                    key={clip.id}
                    clip={clip}
                    asset={assets.find((asset) => asset.id === clip.assetId)}
                    leftPercent={(starts[index] / total) * 100}
                    widthPercent={(clipDuration(clip) / total) * 100}
                    selected={clip.id === selectedClipId}
                    dragging={drag?.mode === 'move' && drag.clipId === clip.id}
                    onSelect={() => selectClip(clip.id)}
                    onBodyPointerDown={(event) => {
                      selectClip(clip.id);
                      beginDrag(
                        event,
                        clip.id,
                        'move',
                        index,
                        clip.sourceInSec,
                        clip.sourceOutSec,
                      );
                    }}
                    onTrimStartPointerDown={(event) =>
                      beginDrag(event, clip.id, 'in', index, clip.sourceInSec, clip.sourceOutSec)
                    }
                    onTrimEndPointerDown={(event) =>
                      beginDrag(event, clip.id, 'out', index, clip.sourceInSec, clip.sourceOutSec)
                    }
                  />
                ))}
              </div>
            )}
          </div>

          <TextLane total={total} />

          <div className="flex h-8 shrink-0 items-center gap-1 border-t border-line px-2">
            <SplitButton total={total} />
            <button
              type="button"
              onClick={() => selectedClipId && removeClip(selectedClipId)}
              disabled={!selectedClipId}
              className={cn(
                'rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                selectedClipId
                  ? 'text-ink-2 hover:bg-white/[0.06] hover:text-red-300'
                  : 'cursor-not-allowed text-ink-3/60',
              )}
            >
              Delete clip
            </button>
            <span className="mx-1 h-3 w-px bg-line" aria-hidden="true" />
            <button
              type="button"
              onClick={() => selectedAssetId && appendClip(selectedAssetId)}
              disabled={!selectedAssetId}
              className={cn(
                'rounded-md px-2 py-1 text-[11px] font-medium transition-colors',
                selectedAssetId
                  ? 'text-ink-2 hover:bg-white/[0.06] hover:text-ink'
                  : 'cursor-not-allowed text-ink-3/60',
              )}
            >
              Add selected media
            </button>
            <button
              type="button"
              onClick={addOverlay}
              className="rounded-md px-2 py-1 text-[11px] font-medium text-ink-2 transition-colors hover:bg-white/[0.06] hover:text-ink"
            >
              + Text
            </button>
            <span className="ml-auto hidden text-[10px] text-ink-3 min-[1320px]:block">
              Drag a clip to reorder · drag its edges to trim
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
