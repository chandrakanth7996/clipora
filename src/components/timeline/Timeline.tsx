import { PanelHeader } from '@/components/common/PanelHeader';
import { useEditorStore } from '@/store/editorStore';
import { formatTimecode } from '@/utils/format';

const TICKS = Array.from({ length: 11 }, (_, index) => index * 10);

export function Timeline() {
  const assets = useEditorStore((s) => s.assets);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);
  const asset = assets.find((item) => item.id === selectedAssetId) ?? null;
  const duration = asset?.durationSec ?? 0;

  return (
    <section className="flex h-52 shrink-0 flex-col border-t border-line bg-surface-1">
      <PanelHeader
        title="Timeline"
        action={
          <span className="font-mono text-[11px] tabular-nums text-neutral-500">
            {formatTimecode(0)} / {formatTimecode(duration)}
          </span>
        }
      />

      <div className="relative h-6 shrink-0 border-b border-line bg-surface-0">
        {TICKS.map((percent) => (
          <div
            key={percent}
            className="absolute top-0 h-full border-l border-line/70"
            style={{ left: `${percent}%` }}
            aria-hidden="true"
          />
        ))}
        <span className="absolute left-1 top-0 font-mono text-[10px] leading-6 text-neutral-600">
          0:00
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-3">
        {asset ? (
          <div
            className="relative flex h-16 items-center gap-3 overflow-hidden rounded border border-accent/30 bg-accent/10 px-3"
            title="Read-only view of the imported source. Trimming arrives in Milestone 3."
          >
            {asset.posterUrl ? (
              <img
                src={asset.posterUrl}
                alt=""
                className="h-10 w-[72px] shrink-0 rounded object-cover ring-1 ring-white/10"
              />
            ) : null}
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-neutral-100">
                {asset.name}
              </p>
              <p className="font-mono text-[10px] text-neutral-400">
                {formatTimecode(asset.durationSec)} · read-only
              </p>
            </div>
            <span className="ml-auto shrink-0 rounded-full bg-surface-0/60 px-2 py-0.5 text-[10px] text-neutral-400">
              Trim in Milestone 3
            </span>
          </div>
        ) : (
          <div className="flex h-16 items-center justify-center rounded border border-dashed border-line bg-surface-2/40">
            <p className="text-xs text-neutral-500">
              Import a video to see it on the track.
            </p>
          </div>
        )}
      </div>

      <div className="flex h-8 shrink-0 items-center gap-3 border-t border-line px-3">
        <button
          type="button"
          disabled
          title="Arrives in Milestone 3"
          className="cursor-not-allowed text-[11px] font-medium text-neutral-600"
        >
          Split at playhead
        </button>
        <button
          type="button"
          disabled
          title="Arrives in Milestone 3"
          className="cursor-not-allowed text-[11px] font-medium text-neutral-600"
        >
          Delete clip
        </button>
      </div>
    </section>
  );
}
