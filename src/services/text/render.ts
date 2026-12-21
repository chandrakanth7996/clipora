import type { TextOverlay } from '@/types/project';

const FONT_STACK =
  "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const LINE_HEIGHT = 1.22;
const PADDING = 0.35;

function fontFor(overlay: TextOverlay, fontSize: number): string {
  return `${overlay.weight === 'bold' ? '700' : '400'} ${fontSize}px ${FONT_STACK}`;
}

/**
 * Draws one overlay onto a canvas of the given size.
 *
 * The preview canvas and the exported PNG both call this, at different
 * resolutions, so what you see and what you get cannot drift apart: every
 * measurement is relative to the canvas height.
 */
export function drawOverlay(
  context: CanvasRenderingContext2D,
  overlay: TextOverlay,
  width: number,
  height: number,
): void {
  const lines = overlay.text.split('\n');
  if (lines.every((line) => line.trim() === '')) return;

  const fontSize = Math.max(6, overlay.sizePct * height);
  const lineHeight = fontSize * LINE_HEIGHT;

  context.save();
  context.font = fontFor(overlay, fontSize);
  context.textAlign = overlay.align;
  context.textBaseline = 'middle';
  context.fillStyle = overlay.color;

  const anchorX = overlay.x * width;
  const blockHeight = lines.length * lineHeight;
  const firstLineY = overlay.y * height - blockHeight / 2 + lineHeight / 2;

  if (overlay.background) {
    const widest = lines.reduce(
      (widestLine, line) => Math.max(widestLine, context.measureText(line).width),
      0,
    );
    const pad = fontSize * PADDING;
    const left =
      overlay.align === 'left'
        ? anchorX
        : overlay.align === 'right'
          ? anchorX - widest
          : anchorX - widest / 2;

    context.save();
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    const radius = Math.min(fontSize * 0.28, 18);
    const boxX = left - pad;
    const boxY = firstLineY - lineHeight / 2 - pad * 0.45;
    const boxW = widest + pad * 2;
    const boxH = blockHeight + pad * 0.9;

    if (typeof context.roundRect === 'function') {
      context.beginPath();
      context.roundRect(boxX, boxY, boxW, boxH, radius);
      context.fill();
    } else {
      context.fillRect(boxX, boxY, boxW, boxH);
    }
    context.restore();
  }

  lines.forEach((line, index) => {
    context.fillText(line, anchorX, firstLineY + index * lineHeight);
  });

  context.restore();
}

/** Every overlay that covers `time`, in order. */
export function drawOverlaysAt(
  context: CanvasRenderingContext2D,
  overlays: TextOverlay[],
  width: number,
  height: number,
  time: number,
): void {
  for (const overlay of overlays) {
    if (time >= overlay.startTime && time < overlay.endTime) {
      drawOverlay(context, overlay, width, height);
    }
  }
}

/**
 * Renders one overlay to a transparent PNG at the export resolution.
 * A text-free overlay still produces a fully transparent frame, which is
 * harmless to composite.
 */
export function renderOverlayPng(
  overlay: TextOverlay,
  width: number,
  height: number,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      reject(new Error('Could not open a drawing context for the text overlay.'));
      return;
    }

    drawOverlay(context, overlay, width, height);

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not render the text overlay.'));
        return;
      }
      void blob.arrayBuffer().then(
        (buffer) => resolve(new Uint8Array(buffer)),
        (error: unknown) => reject(error),
      );
    }, 'image/png');
  });
}
