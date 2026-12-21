import { useRef } from 'react';
import { AlertIcon, PlusIcon, SpinnerIcon } from '@/components/common/icons';
import { PanelHeader } from '@/components/common/PanelHeader';
import { ImportDropzone } from '@/components/media-library/ImportDropzone';
import { MediaCard } from '@/components/media-library/MediaCard';
import { useVideoImport } from '@/features/video-import/useVideoImport';
import { ACCEPT_ATTRIBUTE, SIZE_LIMIT_LABEL } from '@/services/media/validate';
import { useEditorStore } from '@/store/editorStore';

export function MediaLibraryPanel() {
  const assets = useEditorStore((s) => s.assets);
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);
  const selectAsset = useEditorStore((s) => s.selectAsset);
  const removeAsset = useEditorStore((s) => s.removeAsset);
  const appendClip = useEditorStore((s) => s.appendClip);
  const { importFiles, importing, importError } = useVideoImport();

  const inputRef = useRef<HTMLInputElement>(null);
  const openPicker = () => inputRef.current?.click();

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r border-line bg-surface-1">
      <PanelHeader
        title="Media"
        action={
          assets.length > 0 ? (
            <span className="rounded-full bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">
              {assets.length}
            </span>
          ) : null
        }
      />

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        multiple
        className="hidden"
        onChange={(event) => {
          if (event.target.files) void importFiles(event.target.files);
          event.target.value = '';
        }}
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {assets.length === 0 ? (
          <ImportDropzone onBrowse={openPicker} busy={importing} />
        ) : (
          <ul className="space-y-1">
            {assets.map((asset) => (
              <MediaCard
                key={asset.id}
                asset={asset}
                selected={asset.id === selectedAssetId}
                onSelect={() => selectAsset(asset.id)}
                onRemove={() => removeAsset(asset.id)}
                onAppend={() => appendClip(asset.id)}
              />
            ))}
          </ul>
        )}

        {importError ? (
          <div className="mt-3 flex gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 p-2.5 text-[11px] leading-relaxed text-amber-200/90">
            <AlertIcon width={13} height={13} className="mt-0.5 shrink-0" />
            <span>{importError}</span>
          </div>
        ) : null}
      </div>

      <div className="border-t border-line p-3">
        <button
          type="button"
          onClick={openPicker}
          disabled={importing}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-white shadow-[0_6px_20px_-8px_var(--color-accent)] transition hover:brightness-110 active:brightness-95 disabled:cursor-wait disabled:opacity-70"
        >
          {importing ? (
            <>
              <SpinnerIcon width={14} height={14} />
              Importing…
            </>
          ) : (
            <>
              <PlusIcon width={14} height={14} />
              Import video
            </>
          )}
        </button>
        <p className="mt-2 text-[10px] leading-relaxed text-neutral-600">
          Stays on this device · MP4, MOV, WebM · up to {SIZE_LIMIT_LABEL}
        </p>
      </div>
    </aside>
  );
}
