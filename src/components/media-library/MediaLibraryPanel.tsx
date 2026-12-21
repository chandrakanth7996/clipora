import { useRef } from 'react';
import { AlertIcon, PlusIcon, SpinnerIcon } from '@/components/common/icons';
import { PanelHeader } from '@/components/common/PanelHeader';
import { ImportDropzone } from '@/components/media-library/ImportDropzone';
import { MediaCard } from '@/components/media-library/MediaCard';
import { useVideoImport } from '@/features/video-import/useVideoImport';
import { ACCEPT_ATTRIBUTE, SIZE_LIMIT_LABEL } from '@/services/media/validate';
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
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-surface-1 ring-1 ring-line">
      <PanelHeader
        title="Media"
        action={
          assets.length > 0 ? (
            <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-ink-3">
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

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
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
          <div className="mt-2 flex gap-2 rounded-lg border border-warn/25 bg-warn/[0.08] p-2 text-[11px] leading-relaxed text-warn/90">
            <AlertIcon width={13} height={13} className="mt-0.5 shrink-0" />
            <span>{importError}</span>
          </div>
        ) : null}
      </div>

      <div className="border-t border-line p-2.5">
        <button
          type="button"
          onClick={openPicker}
          disabled={importing}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-b from-accent to-[#5b4df0] px-3 py-2 text-[12px] font-semibold text-white shadow-[0_1px_0_0_rgba(255,255,255,0.18)_inset,0_6px_18px_-10px_rgba(109,94,252,0.9)] transition hover:brightness-110 active:translate-y-px disabled:cursor-wait disabled:opacity-70"
        >
          {importing ? (
            <>
              <SpinnerIcon width={13} height={13} />
              Importing…
            </>
          ) : (
            <>
              <PlusIcon width={13} height={13} />
              Import video
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[10px] leading-relaxed text-ink-3">
          Stays on this device · MP4, MOV, WebM · {SIZE_LIMIT_LABEL}
        </p>
      </div>
    </aside>
  );
}
