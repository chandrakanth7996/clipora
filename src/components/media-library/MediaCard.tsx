import { FilmIcon, PlusIcon, TrashIcon } from '@/components/common/icons';
import type { MediaAsset } from '@/types/project';
import { formatBytes, formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface MediaCardProps {
  asset: MediaAsset;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onAppend: () => void;
}

export function MediaCard({
  asset,
  selected,
  onSelect,
  onRemove,
  onAppend,
}: MediaCardProps) {
  return (
    <li className="group relative">
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors',
          selected ? 'bg-accent/[0.14] ring-1 ring-accent/50' : 'hover:bg-white/[0.04]',
        )}
      >
        <span className="relative grid h-[38px] w-16 shrink-0 place-items-center overflow-hidden rounded-[5px] bg-black ring-1 ring-white/[0.08]">
          {asset.posterUrl ? (
            <img src={asset.posterUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <FilmIcon width={14} height={14} className="text-ink-3" />
          )}
          <span className="absolute bottom-0 right-0 rounded-tl bg-black/70 px-1 py-px text-[9px] font-medium text-white/90">
            {formatTimecode(asset.durationSec)}
          </span>
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-[11.5px] font-medium leading-tight text-ink">
            {asset.name}
          </span>
          <span className="tnum mt-0.5 block truncate font-mono text-[10px] leading-tight text-ink-3">
            {asset.width}×{asset.height} · {formatBytes(asset.sizeBytes)}
          </span>
        </span>
      </button>

      <div className="absolute right-1 top-1 flex gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={onAppend}
          title={`Add ${asset.name} to the timeline`}
          aria-label={`Add ${asset.name} to the timeline`}
          className="grid h-5 w-5 place-items-center rounded bg-surface-0/90 text-ink-3 backdrop-blur transition-colors hover:text-accent"
        >
          <PlusIcon width={11} height={11} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          title={`Remove ${asset.name}`}
          aria-label={`Remove ${asset.name}`}
          className="grid h-5 w-5 place-items-center rounded bg-surface-0/90 text-ink-3 backdrop-blur transition-colors hover:text-bad"
        >
          <TrashIcon width={11} height={11} />
        </button>
      </div>
    </li>
  );
}
