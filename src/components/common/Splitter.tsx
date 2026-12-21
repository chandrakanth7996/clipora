import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';

interface SplitterProps {
  /** 'x' resizes a column, 'y' resizes a row. */
  axis: 'x' | 'y';
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  /** Dragging a bottom panel up should make it taller. */
  inverted?: boolean;
}

export function Splitter({
  axis,
  value,
  min,
  max,
  onChange,
  label,
  inverted = false,
}: SplitterProps) {
  const startRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startPosition = axis === 'x' ? event.clientX : event.clientY;
    const startValue = value;
    startRef.current = startPosition;
    setDragging(true);
    document.body.style.cursor = axis === 'x' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';

    const onMove = (moveEvent: PointerEvent) => {
      const position = axis === 'x' ? moveEvent.clientX : moveEvent.clientY;
      const delta = position - startRef.current;
      const signed = axis === 'y' && inverted ? -delta : delta;
      onChange(Math.min(max, Math.max(min, startValue + signed)));
    };

    const onUp = () => {
      setDragging(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
      onPointerDown={onPointerDown}
      className={cn(
        'group relative shrink-0 touch-none',
        axis === 'x' ? 'w-1.5 cursor-col-resize' : 'h-1.5 cursor-row-resize',
      )}
    >
      <div
        className={cn(
          'absolute rounded-full transition-colors',
          axis === 'x'
            ? 'inset-y-2 left-1/2 w-px -translate-x-1/2'
            : 'inset-x-2 top-1/2 h-px -translate-y-1/2',
          dragging
            ? 'bg-accent'
            : 'bg-transparent group-hover:bg-line-strong',
        )}
      />
    </div>
  );
}
