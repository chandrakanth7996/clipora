import { UploadIcon } from '@/components/common/icons';
import { SIZE_LIMIT_LABEL } from '@/services/media/validate';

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
      className="group flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-line bg-surface-2/40 px-4 py-9 text-center transition-colors hover:border-accent/60 hover:bg-surface-2/80 disabled:opacity-60"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-accent/10 text-accent ring-1 ring-accent/25 transition-transform group-hover:scale-105">
        <UploadIcon width={18} height={18} />
      </span>
      <span className="space-y-1">
        <span className="block text-xs font-medium text-neutral-200">
          Drop a video anywhere
        </span>
        <span className="block text-[11px] text-neutral-500">or click to browse</span>
      </span>
      <span className="text-[10px] text-neutral-600">
        MP4 · MOV · WebM — up to {SIZE_LIMIT_LABEL}
      </span>
    </button>
  );
}
