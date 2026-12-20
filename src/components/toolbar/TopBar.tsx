import { useEditorStore } from '@/store/editorStore';
import { cn } from '@/utils/cn';

const buttonBase =
  'rounded px-2.5 py-1 text-xs font-medium transition-colors';

function DisabledAction({ label, note }: { label: string; note: string }) {
  return (
    <button
      type="button"
      disabled
      title={note}
      className={cn(buttonBase, 'cursor-not-allowed text-neutral-600')}
    >
      {label}
    </button>
  );
}

export function TopBar() {
  const projectName = useEditorStore((s) => s.projectName);
  const setProjectName = useEditorStore((s) => s.setProjectName);

  return (
    <header className="flex h-12 shrink-0 items-center gap-3 border-b border-line bg-surface-1 px-3">
      <div className="flex items-center gap-2">
        <span className="grid h-6 w-6 place-items-center rounded bg-accent text-[11px] font-bold text-white">
          C
        </span>
        <span className="text-sm font-semibold tracking-tight text-neutral-100">
          Clipora
        </span>
      </div>

      <span className="h-4 w-px bg-line" aria-hidden="true" />

      <input
        aria-label="Project name"
        value={projectName}
        onChange={(event) => setProjectName(event.target.value)}
        className="w-56 rounded border border-transparent bg-transparent px-2 py-1 text-sm text-neutral-200 outline-none transition-colors hover:border-line focus:border-accent"
      />

      <div className="ml-auto flex items-center gap-1">
        <DisabledAction label="Undo" note="Arrives in Milestone 3" />
        <DisabledAction label="Redo" note="Arrives in Milestone 3" />
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          disabled
          title="Arrives in Milestone 4"
          className={cn(
            buttonBase,
            'cursor-not-allowed bg-surface-2 text-neutral-500',
          )}
        >
          Export
        </button>
      </div>
    </header>
  );
}
