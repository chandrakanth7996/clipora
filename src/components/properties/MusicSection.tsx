import { useRef, useState } from 'react';
import { MusicIcon, SpinnerIcon, TrashIcon } from '@/components/common/icons';
import { ingestAudioFile } from '@/services/media/ingestAudio';
import { ACCEPT_AUDIO_ATTRIBUTE } from '@/services/media/validate';
import { useEditorStore } from '@/store/editorStore';
import { formatTimecode } from '@/utils/format';

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  const percent = ((value - min) / (max - min)) * 100;
  return (
    <label className="mt-2 block text-[10px] text-ink-3">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="tnum font-mono text-ink-2">{display}</span>
      </span>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="seek mt-1 w-full"
        style={{ '--progress': `${percent}%` } as React.CSSProperties}
      />
    </label>
  );
}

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
    <section className="border-b border-line px-3 py-2.5">
      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-3">
        Music
      </p>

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
          <div className="flex items-center gap-2 rounded-lg bg-black/25 px-2 py-1.5">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-warn/15 text-warn">
              <MusicIcon width={12} height={12} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium text-ink">{asset.name}</p>
              <p className="tnum font-mono text-[10px] text-ink-3">
                {formatTimecode(asset.durationSec)}
              </p>
            </div>
            <button
              type="button"
              onClick={removeMusic}
              title="Remove the music"
              aria-label="Remove the music"
              className="grid h-6 w-6 place-items-center rounded text-ink-3 transition-colors hover:text-bad"
            >
              <TrashIcon width={12} height={12} />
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
            className="mt-2 w-full rounded-md border border-line px-2 py-1 text-[11px] font-medium text-ink-3 transition-colors hover:text-ink"
          >
            Replace
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-line px-2 py-2 text-[11px] font-medium text-ink-2 transition-colors hover:border-warn/50 hover:text-ink disabled:opacity-60"
        >
          {busy ? (
            <>
              <SpinnerIcon width={12} height={12} />
              Reading…
            </>
          ) : (
            <>
              <MusicIcon width={12} height={12} />
              Add music
            </>
          )}
        </button>
      )}

      {error ? (
        <p className="mt-2 rounded-md border border-warn/25 bg-warn/[0.08] p-1.5 text-[10px] leading-relaxed text-warn/90">
          {error}
        </p>
      ) : null}
    </section>
  );
}
