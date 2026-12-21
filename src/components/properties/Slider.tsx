import type { CSSProperties } from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}

export function Slider({ label, value, min, max, step, display, onChange }: SliderProps) {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;

  return (
    <label className="mt-2.5 block">
      <span className="flex items-baseline justify-between">
        <span className="text-[11px] text-ink-3">{label}</span>
        <span className="tnum font-mono text-[10.5px] text-ink-2">{display}</span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="seek mt-1 w-full"
        style={{ '--progress': `${percent}%` } as CSSProperties}
      />
    </label>
  );
}
