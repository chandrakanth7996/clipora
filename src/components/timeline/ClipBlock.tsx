import type { PointerEvent as ReactPointerEvent } from 'react';
import type { Clip, MediaAsset } from '@/types/project';
import { clipDuration } from '@/types/project';
import { formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface ClipBlockProps {
  clip: Clip;
  asset: MediaAsset | undefined;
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
      style={{ width: `${widthPercent}%` }}
      className={cn(
        'group relative h-full shrink-0 overflow-hidden border-r border-surface-0/80 px-0.5 py-0.5 transition-opacity',
        dragging ? 'opacity-50' : 'opacity-100',
      )}
    >
      <div
        className={cn(
          'relative flex h-full cursor-grab items-center overflow-hidden rounded-md',
          selected
            ? 'bg-accent/20 ring-1 ring-accent'
            : 'bg-surface-2 ring-1 ring-white/5 hover:bg-surface-2/80',
        )}
      >
        {asset?.posterUrl ? (
          <>
            <img
              src={asset.posterUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-[0.18]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-surface-0/70 via-surface-0/30 to-surface-0/70" />
          </>
        ) : null}

        <div className="relative min-w-0 px-2">
          <p className="truncate text-[11px] font-medium text-neutral-100">
            {asset?.name ?? 'Missing media'}
          </p>
          <p className="font-mono text-[10px] text-neutral-400">
            {formatTimecode(clip.sourceInSec)} → {formatTimecode(clip.sourceOutSec)}
          </p>
        </div>

        <div
          role="separator"
          aria-label="Trim start"
          onPointerDown={onTrimStartPointerDown}
          className={cn(
            'absolute inset-y-0 left-0 w-1.5 cursor-ew-resize rounded-l-md bg-accent/80 transition-opacity',
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-60',
          )}
        />
        <div
          role="separator"
          aria-label="Trim end"
          onPointerDown={onTrimEndPointerDown}
          className={cn(
            'absolute inset-y-0 right-0 w-1.5 cursor-ew-resize rounded-r-md bg-accent/80 transition-opacity',
            selected ? 'opacity-100' : 'opacity-0 group-hover:opacity-60',
          )}
        />
      </div>
    </div>
  );
}
