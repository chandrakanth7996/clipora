import { EmptyState } from '@/components/common/EmptyState';
import { PanelHeader } from '@/components/common/PanelHeader';

export function MediaLibraryPanel() {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-surface-1">
      <PanelHeader title="Media" />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <EmptyState
          title="No media yet"
          description="Importing a video arrives in Milestone 2. The file will stay on this device."
        />
      </div>
      <div className="border-t border-line p-3">
        <button
          type="button"
          disabled
          title="Arrives in Milestone 2"
          className="w-full cursor-not-allowed rounded border border-line bg-surface-2 px-3 py-2 text-xs font-medium text-neutral-500"
        >
          Import video
        </button>
        <p className="mt-2 text-[10px] leading-relaxed text-neutral-600">
          Limit in v1: about 5 minutes or 300 MB per file.
        </p>
      </div>
    </aside>
  );
}
