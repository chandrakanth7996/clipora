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
      className="group flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-white/[0.09] px-4 py-9 text-center transition-colors hover:border-accent/50 hover:bg-white/[0.02] disabled:opacity-60"
    >
      <span className="grid h-11 w-11 place-items-center rounded-full bg-accent/[0.12] text-accent ring-1 ring-accent/25 transition-transform duration-200 group-hover:scale-105">
        <UploadIcon width={17} height={17} />
      </span>
      <span className="space-y-0.5">
        <span className="block text-[12px] font-medium text-ink-2">
          Drop a video anywhere
        </span>
        <span className="block text-[11px] text-ink-3">or click to browse</span>
      </span>
      <span className="text-[10px] text-ink-3/80">
        MP4 · MOV · WebM — up to {SIZE_LIMIT_LABEL}
      </span>
    </button>
  );
}
