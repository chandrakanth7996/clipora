import type { CSSProperties } from 'react';
import { MuteIcon, PauseIcon, PlayIcon, VolumeIcon } from '@/components/common/icons';
import { useEditorStore } from '@/store/editorStore';
import { formatTimecode } from '@/utils/format';

interface TransportBarProps {
  playing: boolean;
  muted: boolean;
  total: number;
  disabled: boolean;
  onToggle: () => void;
  onSeek: (seconds: number) => void;
  onToggleMute: () => void;
}

export function TransportBar({
  playing,
  muted,
  total,
  disabled,
  onToggle,
  onSeek,
  onToggleMute,
}: TransportBarProps) {
  const playhead = useEditorStore((s) => s.playhead);
  const time = Math.min(playhead, total);
  const progress = total > 0 ? (time / total) * 100 : 0;

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 border-t border-line bg-surface-1 px-3">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={playing ? 'Pause' : 'Play'}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-white shadow-[0_6px_18px_-8px_var(--color-accent)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-neutral-600 disabled:shadow-none"
      >
        {playing ? <PauseIcon width={14} height={14} /> : <PlayIcon width={14} height={14} />}
      </button>

      <span className="w-24 shrink-0 font-mono text-[11px] tabular-nums text-neutral-400">
        {formatTimecode(time)} / {formatTimecode(total)}
      </span>

      <input
        type="range"
        className="seek min-w-0 flex-1"
        min={0}
        max={total || 0}
        step={0.01}
        value={time}
        disabled={disabled}
        aria-label="Seek"
        onChange={(event) => onSeek(Number(event.target.value))}
        style={{ '--progress': `${progress}%` } as CSSProperties}
      />

      <button
        type="button"
        onClick={onToggleMute}
        disabled={disabled}
        aria-label={muted ? 'Unmute' : 'Mute'}
        className="grid h-7 w-7 shrink-0 place-items-center rounded text-neutral-400 transition hover:bg-surface-2 hover:text-neutral-200 disabled:opacity-40"
      >
        {muted ? <MuteIcon width={15} height={15} /> : <VolumeIcon width={15} height={15} />}
      </button>
    </div>
  );
}
