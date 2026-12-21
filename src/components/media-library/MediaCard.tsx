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
          'flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors',
          selected
            ? 'bg-accent/10 ring-1 ring-accent/40'
            : 'hover:bg-surface-2',
        )}
      >
        <span className="relative grid h-11 w-[74px] shrink-0 place-items-center overflow-hidden rounded bg-black ring-1 ring-white/5">
          {asset.posterUrl ? (
            <img
              src={asset.posterUrl}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            <FilmIcon className="text-neutral-600" />
          )}
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-medium text-neutral-200">
            {asset.name}
          </span>
          <span className="mt-0.5 block truncate font-mono text-[10px] text-neutral-500">
            {formatTimecode(asset.durationSec)} · {asset.width}×{asset.height}
          </span>
          <span className="block truncate text-[10px] text-neutral-600">
            {formatBytes(asset.sizeBytes)}
          </span>
        </span>
      </button>

      <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <button
          type="button"
          onClick={onAppend}
          title={`Add ${asset.name} to the timeline`}
          aria-label={`Add ${asset.name} to the timeline`}
          className="grid h-6 w-6 place-items-center rounded-md bg-surface-0/80 text-neutral-400 backdrop-blur transition-colors hover:text-accent"
        >
          <PlusIcon width={13} height={13} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          title={`Remove ${asset.name}`}
          aria-label={`Remove ${asset.name}`}
          className="grid h-6 w-6 place-items-center rounded-md bg-surface-0/80 text-neutral-500 backdrop-blur transition-colors hover:text-red-400"
        >
          <TrashIcon width={13} height={13} />
        </button>
      </div>
    </li>
  );
}
