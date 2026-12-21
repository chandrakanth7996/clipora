import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { PanelHeader } from '@/components/common/PanelHeader';
import { ClipBlock } from '@/components/timeline/ClipBlock';
import { useEditorStore } from '@/store/editorStore';
import {
  clamp,
  clipDuration,
  clipIndexAtTime,
  projectDuration,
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
  /** Pixels per second, captured when the drag starts. */
  pps: number;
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
    <span className="font-mono text-[11px] tabular-nums text-neutral-400">
      {formatTimecode(Math.min(playhead, total))} / {formatTimecode(total)}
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
      <div className="absolute -left-[5px] -top-0 h-2.5 w-2.5 rotate-45 rounded-sm bg-accent" />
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
        'rounded px-2 py-1 text-[11px] font-medium transition-colors',
        canSplit
          ? 'text-neutral-300 hover:bg-surface-2 hover:text-neutral-100'
          : 'cursor-not-allowed text-neutral-600',
      )}
    >
      Split at playhead
    </button>
  );
}

export function Timeline() {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);
  const selectClip = useEditorStore((s) => s.selectClip);
  const removeClip = useEditorStore((s) => s.removeClip);
  const appendClip = useEditorStore((s) => s.appendClip);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);

  const trackRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  const total = projectDuration(clips);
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
        const totalNow = projectDuration(list);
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
    <section className="flex h-56 shrink-0 flex-col border-t border-line bg-surface-1">
      <PanelHeader title="Timeline" action={<TimelineClock total={total} />} />

      <div className="relative flex-1 overflow-hidden">
        <div
          data-testid="timeline-ruler"
          className="relative h-6 shrink-0 cursor-pointer border-b border-line bg-surface-0"
          onPointerDown={(event) => {
            if (total <= 0) return;
            setPlayhead(timeAt(event.clientX));
          }}
        >
          {ticks.map((time) => (
            <div
              key={time}
              className="absolute top-0 h-full border-l border-line/70"
              style={{ left: `${total > 0 ? (time / total) * 100 : 0}%` }}
              aria-hidden="true"
            >
              <span className="ml-1 font-mono text-[10px] leading-6 text-neutral-600">
                {formatTimecode(time)}
              </span>
            </div>
          ))}
        </div>

        <div
          data-testid="timeline-track"
          className="relative h-[calc(100%-1.5rem)] p-2"
          ref={trackRef}
        >
          <PlayheadLine total={total} />

          {clips.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded border border-dashed border-line bg-surface-2/40">
              <p className="text-xs text-neutral-500">
                Import a video to place a clip here.
              </p>
            </div>
          ) : (
            <div className="flex h-full">
              {clips.map((clip, index) => (
                <ClipBlock
                  key={clip.id}
                  clip={clip}
                  asset={assets.find((asset) => asset.id === clip.assetId)}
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
                    beginDrag(
                      event,
                      clip.id,
                      'in',
                      index,
                      clip.sourceInSec,
                      clip.sourceOutSec,
                    )
                  }
                  onTrimEndPointerDown={(event) =>
                    beginDrag(
                      event,
                      clip.id,
                      'out',
                      index,
                      clip.sourceInSec,
                      clip.sourceOutSec,
                    )
                  }
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex h-9 shrink-0 items-center gap-1 border-t border-line px-3">
        <SplitButton total={total} />
        <button
          type="button"
          onClick={() => selectedClipId && removeClip(selectedClipId)}
          disabled={!selectedClipId}
          className={cn(
            'rounded px-2 py-1 text-[11px] font-medium transition-colors',
            selectedClipId
              ? 'text-neutral-300 hover:bg-surface-2 hover:text-red-300'
              : 'cursor-not-allowed text-neutral-600',
          )}
        >
          Delete clip
        </button>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          onClick={() => selectedAssetId && appendClip(selectedAssetId)}
          disabled={!selectedAssetId}
          className={cn(
            'rounded px-2 py-1 text-[11px] font-medium transition-colors',
            selectedAssetId
              ? 'text-neutral-300 hover:bg-surface-2 hover:text-neutral-100'
              : 'cursor-not-allowed text-neutral-600',
          )}
        >
          Add selected media
        </button>
        <span className="ml-auto text-[10px] text-neutral-600">
          Drag a clip to reorder · drag its edges to trim
        </span>
      </div>
    </section>
  );
}
