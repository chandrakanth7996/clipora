import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Clip, MediaAsset } from '@/types/project';
import { clipDuration } from '@/types/project';
import { formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface ClipBlockProps {
  clip: Clip;
  asset: MediaAsset | undefined;
  leftPercent: number;
  widthPercent: number;
  selected: boolean;
  dragging: boolean;
  onSelect: () => void;
  onBodyPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onTrimStartPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onTrimEndPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
}

export function ClipBlock({
  clip,
  asset,
  leftPercent,
  widthPercent,
  selected,
  dragging,
  onSelect,
  onBodyPointerDown,
  onTrimStartPointerDown,
  onTrimEndPointerDown,
}: ClipBlockProps) {
  return (
    <div
      style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
      className={cn(
        'group absolute inset-y-0 px-[2px] py-[3px] transition-opacity duration-150',
        dragging && 'opacity-50',
      )}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label={`${asset?.name ?? 'Missing media'}, ${formatTimecode(clipDuration(clip))}`}
        aria-pressed={selected}
        data-clip-id={clip.id}
        data-in={clip.sourceInSec.toFixed(3)}
        data-out={clip.sourceOutSec.toFixed(3)}
        data-duration={clipDuration(clip).toFixed(3)}
        onClick={onSelect}
        onPointerDown={onBodyPointerDown}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onSelect();
          }
        }}
        className={cn(
          'relative flex h-full cursor-grab items-center gap-1.5 overflow-hidden rounded-lg border transition-all duration-150',
          selected
            ? 'border-accent bg-accent-soft shadow-[0_0_0_2px_rgba(115,87,246,0.18)]'
            : 'border-line bg-surface-1 hover:border-line-strong hover:bg-surface-2/70',
        )}
      >
        {asset?.posterUrl ? (
          <span className="relative h-full w-11 shrink-0 overflow-hidden border-r border-line/70 bg-stage">
            <img src={asset.posterUrl} alt="" className="h-full w-full object-cover opacity-95" />
          </span>
        ) : null}

        <span className="min-w-0 flex-1 py-1 pr-1.5">
          <span
            className={cn(
              'block truncate text-[11px] font-medium leading-tight',
              selected ? 'text-accent' : 'text-ink',
            )}
          >
            {asset?.name ?? 'Missing media'}
          </span>
          <span className="tnum mt-0.5 block truncate font-mono text-[9.5px] text-ink-3">
            {formatTimecode(clip.sourceInSec)} → {formatTimecode(clip.sourceOutSec)}
          </span>
        </span>

        {clip.look && clip.look !== 'none' ? (
          <span className="mr-1.5 shrink-0 rounded bg-surface-2 px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide text-ink-3">
            {clip.look}
          </span>
        ) : null}
      </div>

      <div
        role="separator"
        aria-label="Trim start"
        onPointerDown={onTrimStartPointerDown}
        className={cn(
          'absolute inset-y-[3px] left-0 z-10 flex w-2 cursor-ew-resize items-center justify-center rounded-l-lg transition-opacity duration-150',
          selected ? 'bg-accent opacity-100' : 'bg-accent/60 opacity-0 group-hover:opacity-100',
        )}
      >
        <span className="h-3 w-[2px] rounded-full bg-white/80" />
      </div>

      <div
        role="separator"
        aria-label="Trim end"
        onPointerDown={onTrimEndPointerDown}
        className={cn(
          'absolute inset-y-[3px] right-0 z-10 flex w-2 cursor-ew-resize items-center justify-center rounded-r-lg transition-opacity duration-150',
          selected ? 'bg-accent opacity-100' : 'bg-accent/60 opacity-0 group-hover:opacity-100',
        )}
      >
        <span className="h-3 w-[2px] rounded-full bg-white/80" />
      </div>
    </div>
  );
}
