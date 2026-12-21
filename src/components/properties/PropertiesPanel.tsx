import { PanelHeader } from '@/components/common/PanelHeader';
import { useEditorStore } from '@/store/editorStore';
import { clipDuration } from '@/types/project';
import { formatBytes, formatTimecode } from '@/utils/format';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[3px]">
      <dt className="shrink-0 text-[11px] text-ink-3">{label}</dt>
      <dd className="tnum truncate font-mono text-[11px] text-ink-2">{value}</dd>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b border-line px-3 py-2.5 last:border-b-0">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-3">
        {title}
      </p>
      {children}
    </section>
  );
}

export function PropertiesPanel() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const assets = useEditorStore((s) => s.assets);
  const clips = useEditorStore((s) => s.clips);
  const selectedClipId = useEditorStore((s) => s.selectedClipId);

  const clip = clips.find((item) => item.id === selectedClipId) ?? null;
  const asset = clip ? (assets.find((item) => item.id === clip.assetId) ?? null) : null;

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-surface-1 ring-1 ring-line">
      <PanelHeader title="Properties" />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <Section title="Project">
          <dl>
            <Row label="Aspect ratio" value={aspectRatio} />
            <Row label="Media" value={String(assets.length)} />
            <Row label="Clips" value={String(clips.length)} />
          </dl>
        </Section>

        {clip && asset ? (
          <Section title="Selected clip">
            <div className="overflow-hidden rounded-lg bg-black ring-1 ring-white/[0.06]">
              {asset.posterUrl ? (
                <img
                  src={asset.posterUrl}
                  alt=""
                  className="max-h-24 w-full bg-black object-contain"
                />
              ) : (
                <div className="aspect-video w-full" />
              )}
            </div>
            <p className="mt-2 truncate text-[11.5px] font-medium text-ink">
              {asset.name}
            </p>
            <dl className="mt-1">
              <Row label="In" value={formatTimecode(clip.sourceInSec)} />
              <Row label="Out" value={formatTimecode(clip.sourceOutSec)} />
              <Row label="Length" value={formatTimecode(clipDuration(clip))} />
              <Row label="Source" value={`${asset.width} × ${asset.height}`} />
              <Row label="File size" value={formatBytes(asset.sizeBytes)} />
            </dl>
            <p className="mt-2 text-[10px] leading-relaxed text-ink-3/80">
              Drag the clip edges on the timeline to trim, or its body to reorder.
            </p>
          </Section>
        ) : (
          <div className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
            <p className="text-[12px] font-medium text-ink-2">No clip selected</p>
            <p className="text-[11px] leading-relaxed text-ink-3">
              Select a clip on the timeline to see its in point, out point and
              length.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
