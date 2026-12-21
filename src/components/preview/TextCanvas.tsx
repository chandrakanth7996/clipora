import { useCallback, useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { drawOverlaysAt } from '@/services/text/render';
import { useEditorStore } from '@/store/editorStore';
import { clamp } from '@/types/project';

/**
 * Draws the text layer over the video with the same function that renders the
 * export PNG, so the preview and the output agree by construction.
 */
export function TextCanvas() {
  const overlays = useEditorStore((s) => s.overlays);
  const playhead = useEditorStore((s) => s.playhead);
  const selectedOverlayId = useEditorStore((s) => s.selectedOverlayId);
  const updateOverlay = useEditorStore((s) => s.updateOverlay);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const width = parent.clientWidth;
    const height = parent.clientHeight;
    if (width === 0 || height === 0) return;

    const ratio = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }

    const context = canvas.getContext('2d');
    if (!context) return;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    drawOverlaysAt(context, overlays, width, height, playhead);
  }, [overlays, playhead]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!parent) return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(parent);
    return () => observer.disconnect();
  }, [draw]);

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!selectedOverlayId) return;
    event.preventDefault();
    event.stopPropagation();
    draggingRef.current = true;

    const move = (moveEvent: PointerEvent) => {
      const canvas = canvasRef.current;
      if (!canvas || !draggingRef.current) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      updateOverlay(selectedOverlayId, {
        x: clamp((moveEvent.clientX - rect.left) / rect.width, 0, 1),
        y: clamp((moveEvent.clientY - rect.top) / rect.height, 0, 1),
      });
    };

    const up = () => {
      draggingRef.current = false;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <canvas
      ref={canvasRef}
      data-testid="text-canvas"
      onPointerDown={onPointerDown}
      className={
        selectedOverlayId
          ? 'absolute inset-0 h-full w-full cursor-move'
          : 'pointer-events-none absolute inset-0 h-full w-full'
      }
    />
  );
}
