import { EmptyState } from '@/components/common/EmptyState';
import { PanelHeader } from '@/components/common/PanelHeader';
import { useEditorStore } from '@/store/editorStore';

export function PropertiesPanel() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-line bg-surface-1">
      <PanelHeader title="Properties" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="border-b border-line p-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Project
          </p>
          <dl className="mt-2 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-neutral-500">Aspect ratio</dt>
              <dd className="font-mono text-neutral-300">{aspectRatio}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Clips</dt>
              <dd className="font-mono text-neutral-300">0</dd>
            </div>
          </dl>
        </div>
        <EmptyState
          title="No clip selected"
          description="Select a clip on the timeline to see its source, in point and out point."
        />
      </div>
    </aside>
  );
}
