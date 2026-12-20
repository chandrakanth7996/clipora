import { PanelHeader } from '@/components/common/PanelHeader';
import { useEditorStore } from '@/store/editorStore';
import { formatBytes, formatTimecode } from '@/utils/format';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-neutral-500">{label}</dt>
      <dd className="truncate font-mono text-[11px] text-neutral-300">{value}</dd>
    </div>
  );
}

export function PropertiesPanel() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const assets = useEditorStore((s) => s.assets);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);
  const asset = assets.find((item) => item.id === selectedAssetId) ?? null;

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-line bg-surface-1">
      <PanelHeader title="Properties" />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <section className="border-b border-line p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Project
          </p>
          <dl className="mt-2 space-y-1.5 text-xs">
            <Row label="Aspect ratio" value={aspectRatio} />
            <Row label="Media" value={String(assets.length)} />
            <Row label="Clips" value="0" />
          </dl>
        </section>

        {asset ? (
          <section className="p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Selected media
            </p>
            <div className="mt-2 overflow-hidden rounded-lg ring-1 ring-white/5">
              {asset.posterUrl ? (
                <img src={asset.posterUrl} alt="" className="w-full object-cover" />
              ) : (
                <div className="aspect-video w-full bg-black" />
              )}
            </div>
            <p className="mt-2 truncate text-xs font-medium text-neutral-200">
              {asset.name}
            </p>
            <dl className="mt-2 space-y-1.5 text-xs">
              <Row
                label="Resolution"
                value={`${asset.width} × ${asset.height}`}
              />
              <Row label="Duration" value={formatTimecode(asset.durationSec)} />
              <Row label="Size" value={formatBytes(asset.sizeBytes)} />
              <Row label="Format" value={asset.mimeType || 'unknown'} />
            </dl>
          </section>
        ) : (
          <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
            <p className="text-sm font-medium text-neutral-300">
              Nothing selected
            </p>
            <p className="text-xs leading-relaxed text-neutral-500">
              Pick a file in the media panel to see its details here.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
