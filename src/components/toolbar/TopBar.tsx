import { useEffect, useState } from 'react';
import { ExportDialog } from '@/components/export/ExportDialog';
import { RedoIcon, UndoIcon } from '@/components/common/icons';
import { useEditorStore } from '@/store/editorStore';
import { cn } from '@/utils/cn';

const iconButton =
  'grid h-7 w-7 place-items-center rounded-md text-ink-3 transition-colors';

export function TopBar() {
  const projectName = useEditorStore((s) => s.projectName);
  const setProjectName = useEditorStore((s) => s.setProjectName);
  const clips = useEditorStore((s) => s.clips);
  const pastCount = useEditorStore((s) => s.past.length);
  const futureCount = useEditorStore((s) => s.future.length);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      const isUndo = key === 'z' && !event.shiftKey;
      const isRedo = (key === 'z' && event.shiftKey) || key === 'y';
      if (!isUndo && !isRedo) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      event.preventDefault();
      if (isUndo) undo();
      else redo();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [redo, undo]);

  return (
    <header className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-surface-1 px-2.5 ring-1 ring-line">
      <div className="flex items-center gap-2 pl-1">
        <span className="relative grid h-6 w-6 place-items-center overflow-hidden rounded-[7px] bg-gradient-to-br from-accent to-accent-2 text-[11px] font-bold text-white shadow-[0_2px_10px_-2px_rgba(109,94,252,0.8)]">
          C
        </span>
        <span className="text-[13px] font-semibold tracking-[-0.01em] text-ink">
          Clipora
        </span>
      </div>

      <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />

      <input
        aria-label="Project name"
        value={projectName}
        onChange={(event) => setProjectName(event.target.value)}
        className="w-56 rounded-md border border-transparent bg-transparent px-2 py-1 text-[13px] text-ink-2 outline-none transition-colors hover:border-line hover:text-ink focus:border-accent/60 focus:text-ink"
      />

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={undo}
          disabled={pastCount === 0}
          title="Undo (Ctrl+Z)"
          className={cn(
            iconButton,
            pastCount === 0
              ? 'cursor-not-allowed opacity-35'
              : 'hover:bg-white/[0.06] hover:text-ink',
          )}
          aria-label="Undo"
        >
          <UndoIcon width={14} height={14} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureCount === 0}
          title="Redo (Ctrl+Shift+Z)"
          className={cn(
            iconButton,
            futureCount === 0
              ? 'cursor-not-allowed opacity-35'
              : 'hover:bg-white/[0.06] hover:text-ink',
          )}
          aria-label="Redo"
        >
          <RedoIcon width={14} height={14} />
        </button>

        <span className="mx-1.5 h-4 w-px bg-line" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          disabled={clips.length === 0}
          title={
            clips.length === 0
              ? 'Add a clip to the timeline first'
              : 'Export the timeline as an MP4'
          }
          className={cn(
            'rounded-md px-3 py-1.5 text-[12px] font-semibold transition-all',
            clips.length === 0
              ? 'cursor-not-allowed bg-surface-2 text-ink-3'
              : 'bg-gradient-to-b from-accent to-[#5b4df0] text-white shadow-[0_1px_0_0_rgba(255,255,255,0.18)_inset,0_6px_16px_-8px_rgba(109,94,252,0.9)] hover:brightness-110 active:translate-y-px',
          )}
        >
          Export
        </button>
      </div>

      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
    </header>
  );
}
