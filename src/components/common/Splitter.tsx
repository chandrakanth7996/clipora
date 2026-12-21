import { useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/utils/cn';

interface SplitterProps {
  axis: 'x' | 'y';
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  onCommit?: () => void;
  label: string;
}

export function Splitter({ axis, value, min, max, onChange, onCommit, label }: SplitterProps) {
  const [dragging, setDragging] = useState(false);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const start = axis === 'x' ? event.clientX : event.clientY;
    const from = value;
    setDragging(true);

    const move = (moveEvent: PointerEvent) => {
      const now = axis === 'x' ? moveEvent.clientX : moveEvent.clientY;
      const delta = axis === 'x' ? now - start : start - now;
      onChange(Math.min(max, Math.max(min, from + delta)));
    };

    const up = () => {
      setDragging(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      onCommit?.();
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'}
      tabIndex={0}
      onPointerDown={onPointerDown}
      className={cn(
        'group relative shrink-0 transition-colors',
        axis === 'x' ? 'w-1.5 cursor-col-resize' : 'h-1.5 cursor-row-resize',
        dragging ? 'bg-accent/25' : 'bg-transparent hover:bg-accent/15',
      )}
    >
      <span
        className={cn(
          'absolute rounded-full bg-line-strong transition-colors group-hover:bg-accent/60',
          axis === 'x'
            ? 'inset-y-1/4 left-1/2 w-px -translate-x-1/2'
            : 'inset-x-1/4 top-1/2 h-px -translate-y-1/2',
        )}
      />
    </div>
  );
}
