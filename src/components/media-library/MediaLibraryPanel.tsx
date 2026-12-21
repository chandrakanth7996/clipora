import { useRef } from 'react';
import { AlertIcon, PlusIcon, SpinnerIcon } from '@/components/common/icons';
import { PanelHeader } from '@/components/common/PanelHeader';
import { ImportDropzone } from '@/components/media-library/ImportDropzone';
import { MediaCard } from '@/components/media-library/MediaCard';
import { useVideoImport } from '@/features/video-import/useVideoImport';
import { ACCEPT_ATTRIBUTE } from '@/services/media/validate';
import { useEditorStore } from '@/store/editorStore';

export function MediaLibraryPanel() {
  const allAssets = useEditorStore((s) => s.assets);
  const assets = allAssets.filter((asset) => asset.kind !== 'audio');
  const selectedAssetId = useEditorStore((s) => s.selectedAssetId);
  const selectAsset = useEditorStore((s) => s.selectAsset);
  const removeAsset = useEditorStore((s) => s.removeAsset);
  const appendClip = useEditorStore((s) => s.appendClip);
  const { importFiles, importing, importError } = useVideoImport();

  const inputRef = useRef<HTMLInputElement>(null);
  const openPicker = () => inputRef.current?.click();

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface-1 shadow-[var(--shadow-panel)]">
      <PanelHeader
        title="Media"
        action={
          <span className="tnum rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[10.5px] font-medium text-ink-3">
            {assets.length}
          </span>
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

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {assets.length === 0 ? (
          <ImportDropzone onBrowse={openPicker} busy={importing} />
        ) : (
          <ul className="space-y-1">
            {assets.map((asset) => (
              <li key={asset.id}>
                <MediaCard
                  asset={asset}
                  selected={asset.id === selectedAssetId}
                  onSelect={() => selectAsset(asset.id)}
                  onRemove={() => removeAsset(asset.id)}
                  onAppend={() => appendClip(asset.id)}
                />
              </li>
            ))}
          </ul>
        )}

        {importError ? (
          <div className="mt-2.5 flex gap-2 rounded-xl border border-warn/30 bg-warn/[0.08] p-2.5 text-[11px] leading-relaxed text-ink-2">
            <AlertIcon width={13} height={13} className="mt-0.5 shrink-0 text-warn" />
            <span>{importError}</span>
          </div>
        ) : null}
      </div>

      <div className="border-t border-line p-2.5">
        <button
          type="button"
          onClick={openPicker}
          disabled={importing}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-[12px] font-semibold text-white shadow-[0_6px_16px_-8px_rgba(115,87,246,0.9)] transition-all duration-150 hover:bg-accent-deep active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {importing ? (
            <>
              <SpinnerIcon width={13} height={13} className="animate-spin" />
              Importing…
            </>
          ) : (
            <>
              <PlusIcon width={14} height={14} />
              Import media
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[10.5px] leading-relaxed text-ink-3">
          Stays on this device · never uploaded
        </p>
      </div>
    </aside>
  );
}
