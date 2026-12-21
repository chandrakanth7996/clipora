import { useEffect, useState } from 'react';
import { UploadIcon } from '@/components/common/icons';
import { MediaLibraryPanel } from '@/components/media-library/MediaLibraryPanel';
import { PreviewStage } from '@/components/preview/PreviewStage';
import { PropertiesPanel } from '@/components/properties/PropertiesPanel';
import { Timeline } from '@/components/timeline/Timeline';
import { TopBar } from '@/components/toolbar/TopBar';
import { useVideoImport } from '@/features/video-import/useVideoImport';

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
  const { importFiles } = useVideoImport();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let depth = 0;

    const carriesFiles = (event: DragEvent) =>
      Array.from(event.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      depth += 1;
      setDragging(true);
    };

    const onDragOver = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
    };

    const onDragLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };

    const onDrop = (event: DragEvent) => {
      if (!event.dataTransfer) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      if (event.dataTransfer.files.length > 0) {
        void importFiles(event.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [importFiles]);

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
          Phase 3 · Editing — all processing happens on this device
        </span>
        <BuildStamp />
      </footer>

      {dragging ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-surface-0/80 p-10 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-accent/60 bg-surface-1/90 px-16 py-12 text-center shadow-2xl">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent/15 text-accent">
              <UploadIcon width={20} height={20} />
            </span>
            <p className="text-sm font-semibold text-neutral-100">
              Drop to import
            </p>
            <p className="text-xs text-neutral-500">
              MP4, MOV or WebM — the file stays on this device
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
