import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { useEditorStore } from '@/store/editorStore';
import { clamp, overlayDuration } from '@/types/project';
import { formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface TextLaneProps {
  total: number;
}

interface DragState {
  id: string;
  startX: number;
  startTime: number;
  endTime: number;
  pps: number;
}

export function TextLane({ total }: TextLaneProps) {
  const overlays = useEditorStore((s) => s.overlays);
  const selectedOverlayId = useEditorStore((s) => s.selectedOverlayId);
  const selectOverlay = useEditorStore((s) => s.selectOverlay);
  const updateOverlay = useEditorStore((s) => s.updateOverlay);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);

  const laneRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  useEffect(() => {
    if (!drag) return;

    const onMove = (event: PointerEvent) => {
      const delta = (event.clientX - drag.startX) / drag.pps;
      const length = drag.endTime - drag.startTime;
      const start = clamp(drag.startTime + delta, 0, Math.max(0, total - length));
      updateOverlay(drag.id, { startTime: start, endTime: start + length });
    };

    const onUp = () => setDrag(null);

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [drag, total, updateOverlay]);

  if (overlays.length === 0 || total <= 0) return null;

  return (
    <div
      data-testid="text-lane"
      ref={laneRef}
      className="relative h-6 shrink-0 border-t border-line/70"
    >
      <span className="pointer-events-none absolute left-1.5 top-1/2 -translate-y-1/2 text-[9px] font-semibold uppercase tracking-[0.08em] text-ink-3/60">
        Text
      </span>

      {overlays.map((overlay) => {
        const left = (overlay.startTime / total) * 100;
        const width = Math.max(1.5, (overlayDuration(overlay) / total) * 100);
        const selected = overlay.id === selectedOverlayId;

        return (
          <div
            key={overlay.id}
            role="button"
            tabIndex={0}
            aria-label={`Text: ${overlay.text}`}
            aria-pressed={selected}
            data-overlay-id={overlay.id}
            onPointerDown={(event: ReactPointerEvent<HTMLDivElement>) => {
              event.preventDefault();
              event.stopPropagation();
              selectOverlay(overlay.id);
              setPlayhead(overlay.startTime);
              const rect = laneRef.current?.getBoundingClientRect();
              if (!rect || total <= 0) return;
              setDrag({
                id: overlay.id,
                startX: event.clientX,
                startTime: overlay.startTime,
                endTime: overlay.endTime,
                pps: rect.width / total,
              });
            }}
            style={{ left: `${left}%`, width: `${width}%` }}
            className={cn(
              'absolute inset-y-1 flex cursor-grab items-center overflow-hidden rounded-md border px-1.5 transition-colors duration-150',
              selected
                ? 'border-indigo bg-indigo/15 shadow-[0_0_0_2px_rgba(83,104,245,0.15)]'
                : 'border-indigo/30 bg-indigo/[0.08] hover:bg-indigo/15',
            )}
          >
            <span className="truncate text-[10px] font-medium text-indigo">
              {overlay.text.replace(/\n/g, ' ')}
            </span>
            <span className="tnum ml-auto pl-1 font-mono text-[9px] text-indigo/60">
              {formatTimecode(overlayDuration(overlay))}
            </span>
          </div>
        );
      })}
    </div>
  );
}
