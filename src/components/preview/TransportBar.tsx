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
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-full border border-line bg-black/55 px-2 py-1.5 backdrop-blur-md',
        'shadow-[0_8px_28px_-12px_rgba(0,0,0,0.9)]',
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        aria-label={playing ? 'Pause' : 'Play'}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-b from-accent to-[#5b4df0] text-white shadow-[0_1px_0_0_rgba(255,255,255,0.2)_inset,0_4px_14px_-6px_rgba(109,94,252,0.9)] transition hover:brightness-110 active:translate-y-px disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-2 disabled:text-ink-3 disabled:shadow-none"
      >
        {playing ? <PauseIcon width={13} height={13} /> : <PlayIcon width={13} height={13} />}
      </button>

      <span className="tnum shrink-0 font-mono text-[11px] text-ink-2">
        {formatTimecode(time)}
        <span className="text-ink-3"> / {formatTimecode(total)}</span>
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
        className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-ink-3 transition-colors hover:bg-white/10 hover:text-ink disabled:opacity-40"
      >
        {muted ? <MuteIcon width={14} height={14} /> : <VolumeIcon width={14} height={14} />}
      </button>
    </div>
  );
}
