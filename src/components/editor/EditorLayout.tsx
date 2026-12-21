import { useEffect, useState } from 'react';
import { RestoreBanner } from '@/components/common/RestoreBanner';
import { Splitter } from '@/components/common/Splitter';
import { UploadIcon } from '@/components/common/icons';
import { MediaLibraryPanel } from '@/components/media-library/MediaLibraryPanel';
import { PreviewStage } from '@/components/preview/PreviewStage';
import { PropertiesPanel } from '@/components/properties/PropertiesPanel';
import { Timeline } from '@/components/timeline/Timeline';
import { TopBar } from '@/components/toolbar/TopBar';
import { useAutosave, type AutosaveStatus } from '@/features/project/useAutosave';
import { useProjectRestore } from '@/features/project/useProjectRestore';
import { useVideoImport } from '@/features/video-import/useVideoImport';
import { cn } from '@/utils/cn';
import { usePersistentNumber } from '@/hooks/usePersistentNumber';

const TIMELINE_COLLAPSED = 40;

const AUTOSAVE_LABEL: Record<AutosaveStatus, string | null> = {
  idle: null,
  saving: 'Saving…',
  full: 'Saved on this device',
  'structure-only': 'Saved without media — the files were too large',
  failed: 'Not saved',
};

function StatusBar({ autosave }: { autosave: AutosaveStatus }) {
  const built = new Date(__BUILD_TIME__);
  const stamp = `${built.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  const label = AUTOSAVE_LABEL[autosave];

  return (
    <footer className="flex h-6 shrink-0 items-center justify-between px-2 text-[10px] text-ink-3">
      <span className="flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
        v1.7.1 · Production readiness — everything runs on this device
        {label ? (
          <>
            <span className="text-ink-3/50">·</span>
            <span
              className={cn(
                autosave === 'failed' && 'text-bad',
                autosave === 'structure-only' && 'text-warn',
              )}
            >
              {label}
            </span>
          </>
        ) : null}
      </span>
      <span className="tnum font-mono">
        v{__APP_VERSION__} · build {stamp}
      </span>
    </footer>
  );
}

export function EditorLayout() {
  const { importFiles } = useVideoImport();
  const [dragging, setDragging] = useState(false);
  const autosave = useAutosave();
  const { offer, restore, discard } = useProjectRestore();

  const [libraryWidth, setLibraryWidth] = usePersistentNumber(
    'clipora:library-width',
    268,
  );
  const [inspectorWidth, setInspectorWidth] = usePersistentNumber(
    'clipora:inspector-width',
    288,
  );
  const defaultTimelineHeight =
    typeof window !== 'undefined' && window.innerHeight < 720 ? 128 : 176;
  const [timelineHeight, setTimelineHeight] = usePersistentNumber(
    'clipora:timeline-height',
    defaultTimelineHeight,
  );

  const timelineCollapsed = timelineHeight <= TIMELINE_COLLAPSED + 4;
  const viewportHeight =
    typeof window === 'undefined' ? 900 : window.innerHeight;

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
    <div className="flex h-full flex-col gap-1.5 bg-surface-0 p-1.5">
      {offer ? (
        <RestoreBanner
          savedAt={offer.savedAt}
          clipCount={offer.clipCount}
          lostClips={offer.lostClips}
          onRestore={restore}
          onDiscard={discard}
        />
      ) : null}

      <TopBar />

      <div className="flex min-h-0 flex-1 gap-0">
        <div style={{ width: libraryWidth }} className="min-w-0 shrink-0">
          <MediaLibraryPanel />
        </div>

        <Splitter
          axis="x"
          value={libraryWidth}
          min={224}
          max={400}
          onChange={setLibraryWidth}
          label="Resize media panel"
        />

        <main className="flex min-w-0 flex-1 flex-col gap-0">
          <PreviewStage />

          <Splitter
            axis="y"
            inverted
            value={timelineHeight}
            min={TIMELINE_COLLAPSED}
            max={Math.round(viewportHeight * 0.62)}
            onChange={setTimelineHeight}
            label="Resize timeline"
          />

          <Timeline
            height={timelineHeight}
            collapsed={timelineCollapsed}
            onToggleCollapsed={() =>
              setTimelineHeight(
                timelineCollapsed ? 200 : TIMELINE_COLLAPSED,
              )
            }
          />
        </main>

        <Splitter
          axis="x"
          value={inspectorWidth}
          min={240}
          max={400}
          onChange={setInspectorWidth}
          label="Resize properties panel"
        />

        <div
          style={{ width: inspectorWidth }}
          className="hidden min-w-0 shrink-0 min-[1180px]:block"
        >
          <PropertiesPanel />
        </div>
      </div>

      <StatusBar autosave={autosave} />

      {dragging ? (
        <div className="animate-in fixed inset-0 z-50 grid place-items-center bg-surface-0/70 p-10 backdrop-blur-md">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-accent/40 bg-surface-1/90 px-16 py-12 text-center shadow-[0_40px_120px_-40px_rgba(109,94,252,0.8)]">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent/15 text-accent ring-1 ring-accent/30">
              <UploadIcon width={20} height={20} />
            </span>
            <p className="text-sm font-semibold text-ink">Drop to import</p>
            <p className="text-xs text-ink-3">
              MP4, MOV or WebM — the file never leaves this device
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
