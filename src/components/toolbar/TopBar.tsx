import { useEffect, useState } from 'react';
import { DownloadIcon, RedoIcon, UndoIcon } from '@/components/common/icons';
import { ExportDialog } from '@/components/export/ExportDialog';
import type { AutosaveStatus } from '@/features/project/useAutosave';
import { useEditorStore } from '@/store/editorStore';
import { cn } from '@/utils/cn';

const iconButton =
  'grid h-8 w-8 place-items-center rounded-lg text-ink-2 transition-colors duration-150';

const SAVE_LABEL: Record<AutosaveStatus, string> = {
  idle: 'Ready',
  saving: 'Saving…',
  full: 'Saved',
  'structure-only': 'Saved without media',
  failed: 'Not saved',
};

export function TopBar({ autosave }: { autosave: AutosaveStatus }) {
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
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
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

  const saved = autosave === 'full' || autosave === 'saving';

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 rounded-2xl border border-line bg-surface-1 px-3.5 shadow-[var(--shadow-panel)]">
      <div className="flex items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-deep text-[13px] font-bold text-white shadow-[0_6px_16px_-6px_rgba(115,87,246,0.8)]">
          C
        </span>
        <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Clipora</span>
      </div>

      <span className="h-5 w-px bg-line" aria-hidden="true" />

      <div className="flex min-w-0 items-center gap-2">
        <input
          aria-label="Project name"
          value={projectName}
          onChange={(event) => setProjectName(event.target.value)}
          className="w-52 truncate rounded-lg border border-transparent bg-transparent px-2 py-1 text-[13px] font-medium text-ink outline-none transition-colors hover:border-line hover:bg-surface-2 focus:border-accent/50 focus:bg-white"
        />
        <span
          data-testid="save-status"
          title={SAVE_LABEL[autosave]}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
            autosave === 'failed'
              ? 'bg-bad/10 text-bad'
              : autosave === 'structure-only'
                ? 'bg-warn/10 text-warn'
                : 'bg-surface-2 text-ink-3',
          )}
        >
          <span
            className={cn(
              'h-1.5 w-1.5 rounded-full',
              autosave === 'failed'
                ? 'bg-bad'
                : autosave === 'structure-only'
                  ? 'bg-warn'
                  : saved
                    ? 'bg-ok'
                    : 'bg-ink-3/50',
            )}
            aria-hidden="true"
          />
          {SAVE_LABEL[autosave]}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={undo}
          disabled={pastCount === 0}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className={cn(
            iconButton,
            pastCount === 0
              ? 'cursor-not-allowed text-ink-3/40'
              : 'hover:bg-surface-2 hover:text-ink active:scale-95',
          )}
        >
          <UndoIcon width={16} height={16} />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureCount === 0}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          className={cn(
            iconButton,
            futureCount === 0
              ? 'cursor-not-allowed text-ink-3/40'
              : 'hover:bg-surface-2 hover:text-ink active:scale-95',
          )}
        >
          <RedoIcon width={16} height={16} />
        </button>

        <span className="mx-1.5 h-5 w-px bg-line" aria-hidden="true" />

        <button
          type="button"
          onClick={() => setExportOpen(true)}
          disabled={clips.length === 0}
          title={clips.length === 0 ? 'Add a clip to the timeline first' : 'Export the project'}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold text-white transition-all duration-150',
            clips.length === 0
              ? 'cursor-not-allowed bg-ink-3/25'
              : 'bg-gradient-to-b from-accent to-accent-deep shadow-[0_8px_20px_-8px_rgba(115,87,246,0.9)] hover:brightness-105 active:scale-[0.98]',
          )}
        >
          <DownloadIcon width={14} height={14} />
          Export
        </button>
      </div>

      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
    </header>
  );
}
