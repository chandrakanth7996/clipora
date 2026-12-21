import { UploadIcon } from '@/components/common/icons';

interface ImportDropzoneProps {
  onBrowse: () => void;
  busy: boolean;
}

export function ImportDropzone({ onBrowse, busy }: ImportDropzoneProps) {
  return (
    <button
      type="button"
      onClick={onBrowse}
      disabled={busy}
      className="group flex w-full flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-2/60 px-4 py-8 text-center transition-all duration-150 hover:border-accent/50 hover:bg-accent-soft focus-visible:border-accent disabled:opacity-60"
    >
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface-1 text-accent shadow-[var(--shadow-raised)] transition-transform duration-150 group-hover:-translate-y-0.5">
        <UploadIcon width={18} height={18} />
      </span>
      <span className="space-y-0.5">
        <span className="block text-[13px] font-semibold text-ink">Your media starts here</span>
        <span className="block text-[11.5px] leading-relaxed text-ink-3">
          Drop a video anywhere, or click to browse
        </span>
      </span>
      <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink-3/70">
        MP4 · MOV · WebM · up to 300 MB
      </span>
    </button>
  );
}
