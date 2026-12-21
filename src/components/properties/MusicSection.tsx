import { useRef, useState } from 'react';
import { MusicIcon, SpinnerIcon, TrashIcon } from '@/components/common/icons';
import { ingestAudioFile } from '@/services/media/ingestAudio';
import { ACCEPT_AUDIO_ATTRIBUTE } from '@/services/media/validate';
import { useEditorStore } from '@/store/editorStore';
import { formatTimecode } from '@/utils/format';
import { Slider } from '@/components/properties/Slider';

export function MusicSection() {
  const music = useEditorStore((s) => s.music);
  const assets = useEditorStore((s) => s.assets);
  const addAudioAsset = useEditorStore((s) => s.addAudioAsset);
  const setMusic = useEditorStore((s) => s.setMusic);
  const updateMusic = useEditorStore((s) => s.updateMusic);
  const removeMusic = useEditorStore((s) => s.removeMusic);

  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const asset = music ? (assets.find((item) => item.id === music.assetId) ?? null) : null;

  const onFile = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const imported = await ingestAudioFile(file);
      addAudioAsset(imported);
      setMusic(imported.id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not import that audio file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="border-t border-line px-3.5 py-3">
      <h3 className="mb-2 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">
        Music
      </h3>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_AUDIO_ATTRIBUTE}
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onFile(file);
          event.target.value = '';
        }}
      />

      {music && asset ? (
        <>
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-2/70 p-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo/10 text-indigo">
              <MusicIcon width={14} height={14} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium text-ink">{asset.name}</p>
              <p className="tnum font-mono text-[10.5px] text-ink-3">
                {formatTimecode(asset.durationSec)}
              </p>
            </div>
            <button
              type="button"
              onClick={removeMusic}
              title="Remove the music"
              aria-label="Remove the music"
              className="grid h-7 w-7 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-surface-1 hover:text-bad"
            >
              <TrashIcon width={13} height={13} />
            </button>
          </div>

          <Slider
            label="Volume"
            value={music.volume}
            min={0}
            max={1}
            step={0.01}
            display={`${Math.round(music.volume * 100)}%`}
            onChange={(volume) => updateMusic({ volume })}
          />
          <Slider
            label="Fade out"
            value={music.fadeOutSec}
            min={0}
            max={8}
            step={0.5}
            display={music.fadeOutSec === 0 ? 'off' : `${music.fadeOutSec.toFixed(1)}s`}
            onChange={(fadeOutSec) => updateMusic({ fadeOutSec })}
          />

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="mt-2 w-full rounded-lg border border-line px-2 py-1.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:border-line-strong hover:bg-surface-2"
          >
            Replace track
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong px-2 py-2.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:border-accent/50 hover:bg-accent-soft hover:text-accent disabled:opacity-60"
        >
          {busy ? (
            <>
              <SpinnerIcon width={13} height={13} className="animate-spin" />
              Reading…
            </>
          ) : (
            <>
              <MusicIcon width={13} height={13} />
              Add music
            </>
          )}
        </button>
      )}

      {error ? (
        <p className="mt-2 rounded-lg border border-warn/30 bg-warn/[0.08] p-2 text-[10.5px] leading-relaxed text-ink-2">
          {error}
        </p>
      ) : null}
    </section>
  );
}
