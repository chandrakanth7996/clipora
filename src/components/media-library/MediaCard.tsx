import { PlusIcon, TrashIcon } from '@/components/common/icons';
import type { MediaAsset } from '@/types/project';
import { formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface MediaCardProps {
  asset: MediaAsset;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onAppend: () => void;
}

export function MediaCard({ asset, selected, onSelect, onRemove, onAppend }: MediaCardProps) {
  return (
    <div
      className={cn(
        'group relative flex items-center gap-2.5 rounded-xl border p-2 transition-all duration-150',
        selected
          ? 'border-accent/60 bg-accent-soft shadow-[0_0_0_3px_rgba(115,87,246,0.08)]'
          : 'border-transparent hover:border-line hover:bg-surface-2',
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
      >
        <span className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-3 ring-1 ring-black/5">
          {asset.posterUrl ? (
            <img src={asset.posterUrl} alt="" className="h-full w-full object-cover" />
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[12.5px] font-medium text-ink">{asset.name}</span>
          <span className="tnum mt-0.5 block truncate font-mono text-[10.5px] text-ink-3">
            {formatTimecode(asset.durationSec)} · {asset.width}×{asset.height}
          </span>
        </span>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          onClick={onAppend}
          title="Add another clip from this file"
          aria-label={`Add another clip from ${asset.name}`}
          className="grid h-6 w-6 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-1 hover:text-accent"
        >
          <PlusIcon width={13} height={13} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          title="Remove from the project"
          aria-label={`Remove ${asset.name}`}
          className="grid h-6 w-6 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-1 hover:text-bad"
        >
          <TrashIcon width={13} height={13} />
        </button>
      </div>
    </div>
  );
}
