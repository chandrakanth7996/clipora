import type { CSSProperties } from 'react';
import { MuteIcon, PauseIcon, PlayIcon, VolumeIcon } from '@/components/common/icons';
import { useEditorStore } from '@/store/editorStore';
import { formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface TransportBarProps {
  playing: boolean;
  muted: boolean;
  total: number;
  disabled: boolean;
  onToggle: () => void;
  onSeek: (time: number) => void;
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
  const progress = total > 0 ? Math.min(100, (playhead / total) * 100) : 0;

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 px-3">
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={playing ? 'Pause' : 'Play'}
        className={cn(
          'grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-150',
          disabled
            ? 'cursor-not-allowed bg-surface-2 text-ink-3/50'
            : 'bg-accent text-white shadow-[0_6px_16px_-8px_rgba(115,87,246,0.9)] hover:bg-accent-deep active:scale-95',
        )}
      >
        {playing ? <PauseIcon width={14} height={14} /> : <PlayIcon width={14} height={14} />}
      </button>

      <span className="tnum shrink-0 font-mono text-[11.5px] tabular-nums text-ink-2">
        {formatTimecode(playhead)}
        <span className="text-ink-3/60"> / {formatTimecode(total)}</span>
      </span>

      <input
        type="range"
        aria-label="Seek"
        min={0}
        max={Math.max(total, 0.1)}
        step={0.01}
        value={Math.min(playhead, total)}
        disabled={disabled}
        onChange={(event) => onSeek(Number(event.target.value))}
        className="seek flex-1"
        style={{ '--progress': `${progress}%` } as CSSProperties}
      />

      <button
        type="button"
        onClick={onToggleMute}
        disabled={disabled}
        aria-label={muted ? 'Unmute' : 'Mute'}
        title={muted ? 'Unmute' : 'Mute'}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40"
      >
        {muted ? <MuteIcon width={14} height={14} /> : <VolumeIcon width={14} height={14} />}
      </button>
    </div>
  );
}
