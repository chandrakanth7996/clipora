import { MediaLibraryPanel } from '@/components/media-library/MediaLibraryPanel';
import { PreviewStage } from '@/components/preview/PreviewStage';
import { PropertiesPanel } from '@/components/properties/PropertiesPanel';
import { Timeline } from '@/components/timeline/Timeline';
import { TopBar } from '@/components/toolbar/TopBar';

function BuildStamp() {
  const built = new Date(__BUILD_TIME__);
  const stamp = `${built.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  return (
    <span className="font-mono text-[10px] text-neutral-600">
      v{__APP_VERSION__} · build {stamp}
    </span>
  );
}

export function EditorLayout() {
  return (
    <div className="flex h-full flex-col bg-surface-0">
      <TopBar />

      <div className="flex min-h-0 flex-1">
        <MediaLibraryPanel />
        <main className="flex min-w-0 flex-1 flex-col">
          <PreviewStage />
          <Timeline />
        </main>
        <PropertiesPanel />
      </div>

      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-line bg-surface-1 px-3">
        <span className="text-[10px] text-neutral-600">
          Phase 1 · Foundation — all processing happens on this device
        </span>
        <BuildStamp />
      </footer>
    </div>
  );
}
