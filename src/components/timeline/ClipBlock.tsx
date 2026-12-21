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
      role="button"
      tabIndex={0}
      aria-label={`${asset?.name ?? 'Clip'}, ${formatTimecode(clipDuration(clip))}`}
      aria-pressed={selected}
      data-clip-id={clip.id}
      data-in={clip.sourceInSec.toFixed(3)}
      data-out={clip.sourceOutSec.toFixed(3)}
      data-duration={clipDuration(clip).toFixed(3)}
      onPointerDown={onBodyPointerDown}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
      className={cn(
        'group absolute inset-y-0 px-[3px] py-[3px] transition-opacity',
        dragging ? 'opacity-45' : 'opacity-100',
      )}
    >
      <div
        className={cn(
          'relative flex h-full cursor-grab items-center overflow-hidden rounded-md transition-colors',
          selected
            ? 'bg-accent/20 ring-1 ring-accent'
            : 'bg-surface-2 ring-1 ring-white/[0.06] hover:bg-surface-3',
        )}
      >
        {asset?.posterUrl ? (
          <img
            src={asset.posterUrl}
            alt=""
            className="h-full w-12 shrink-0 border-r border-white/10 object-cover"
          />
        ) : null}

        <div className="relative min-w-0 px-2">
          <p className="truncate text-[11px] font-medium leading-tight text-ink">
            {asset?.name ?? 'Missing media'}
          </p>
          <p className="tnum font-mono text-[10px] leading-tight text-ink-2">
            {formatTimecode(clip.sourceInSec)} → {formatTimecode(clip.sourceOutSec)}
          </p>
        </div>

      </div>

      {/* Handles sit on the true clip edges so the visible edge is grabbable. */}
      <div
        role="separator"
        aria-label="Trim start"
        onPointerDown={onTrimStartPointerDown}
        className={cn(
          'absolute inset-y-[3px] left-0 z-10 flex w-2 cursor-ew-resize items-center justify-center rounded-l-md bg-accent transition-opacity',
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-70',
        )}
      >
        <span className="h-3 w-[2px] rounded-full bg-white/70" />
      </div>
      <div
        role="separator"
        aria-label="Trim end"
        onPointerDown={onTrimEndPointerDown}
        className={cn(
          'absolute inset-y-[3px] right-0 z-10 flex w-2 cursor-ew-resize items-center justify-center rounded-r-md bg-accent transition-opacity',
          selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-70',
        )}
      >
        <span className="h-3 w-[2px] rounded-full bg-white/70" />
      </div>
    </div>
  );
}
