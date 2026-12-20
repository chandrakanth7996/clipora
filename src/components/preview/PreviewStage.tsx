import { EmptyState } from '@/components/common/EmptyState';
import { useEditorStore } from '@/store/editorStore';
import { ASPECT_RATIOS } from '@/types/project';
import { cn } from '@/utils/cn';

export function PreviewStage() {
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const setAspectRatio = useEditorStore((s) => s.setAspectRatio);

  const active = ASPECT_RATIOS.find((r) => r.value === aspectRatio) ?? ASPECT_RATIOS[0];

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line bg-surface-1 px-3">
        <span className="mr-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
          Canvas
        </span>
        {ASPECT_RATIOS.map((ratio) => (
          <button
            key={ratio.value}
            type="button"
            onClick={() => setAspectRatio(ratio.value)}
            title={ratio.hint}
            aria-pressed={ratio.value === aspectRatio}
            className={cn(
              'rounded px-2 py-1 text-[11px] font-medium transition-colors',
              ratio.value === aspectRatio
                ? 'bg-accent text-white'
                : 'text-neutral-400 hover:bg-surface-2 hover:text-neutral-200',
            )}
          >
            {ratio.label}
          </button>
        ))}
      </div>

      <div
        className="grid min-h-0 flex-1 place-items-center overflow-hidden bg-surface-0 p-6"
        style={{ containerType: 'size' }}
      >
        <div
          data-testid="preview-frame"
          className="grid place-items-center overflow-hidden rounded border border-line bg-black"
          style={{
            width: `min(100cqw, calc(100cqh * ${active.ratio}))`,
            height: `min(100cqh, calc(100cqw / ${active.ratio}))`,
          }}
        >
          <EmptyState
            title="Nothing on the canvas"
            description="Load a video in Milestone 2 and it will play here. This frame already matches your export shape."
          />
        </div>
      </div>
    </section>
  );
}
