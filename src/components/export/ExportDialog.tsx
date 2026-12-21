import { useEffect, useMemo, useRef, useState } from 'react';
import { DownloadIcon, XIcon } from '@/components/common/icons';
import { phaseLabel, useExport } from '@/features/export/useExport';
import { buildExportPlan, outputDimensions } from '@/services/ffmpeg/exportPlan';
import { estimateExportLoad } from '@/services/ffmpeg/limits';
import { useEditorStore } from '@/store/editorStore';
import {
  EXPORT_QUALITY,
  projectDuration,
  type ExportQuality,
  type ExportResolution,
} from '@/types/project';
import { formatBytes, formatTimecode } from '@/utils/format';
import { cn } from '@/utils/cn';

interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-[3px]">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="tnum font-mono text-[11px] text-ink-2">{value}</dd>
    </div>
  );
}

export function ExportDialog({ open, onClose }: ExportDialogProps) {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const transitions = useEditorStore((s) => s.transitions);

  const { phase, progress, error, result, start, cancel, reset } = useExport();

  const [resolution, setResolution] = useState<ExportResolution>('auto');
  const [quality, setQuality] = useState<ExportQuality>('balanced');

  const busy = phase === 'loading' || phase === 'reading' || phase === 'encoding';

  const summary = useMemo(() => {
    if (clips.length === 0) return null;
    const { width, height } = outputDimensions(aspectRatio, assets, resolution);
    const problems = (() => {
      try {
        buildExportPlan(clips, assets, aspectRatio, { resolution, quality, transitions });
        return null;
      } catch (buildError) {
        return buildError instanceof Error ? buildError.message : 'Cannot export.';
      }
    })();
    return {
      width,
      height,
      duration: projectDuration(clips, transitions),
      problems,
      load: estimateExportLoad(clips, assets),
    };
  }, [aspectRatio, assets, clips, quality, resolution, transitions]);

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    // Move focus into the dialog and keep Tab inside it.
    panelRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;

      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose, open]);

  if (!open) return null;

  const percent = Math.round(progress * 100);

  return (
    <div className="fade-in fixed inset-0 z-50 grid place-items-center bg-ink/30 p-6 backdrop-blur-[3px]">
      <p aria-live="polite" className="sr-only">
        {phaseLabel(phase)}
        {phase === 'encoding' ? `, ${percent}%` : ''}
      </p>

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Export video"
        tabIndex={-1}
        className="rise-in w-[27rem] overflow-hidden rounded-2xl border border-line bg-surface-1 shadow-[var(--shadow-pop)] outline-none"
      >
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <div>
            <h2 className="text-[13px] font-semibold text-ink">Export video</h2>
            <p className="text-[10px] text-ink-3">
              Encoded in this tab with FFmpeg.wasm
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="grid h-7 w-7 place-items-center rounded-md text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-40"
          >
            <XIcon width={14} height={14} />
          </button>
        </header>

        <div className="space-y-3 border-t border-line px-4 py-3">
          <dl>
            <Row label="Clips" value={String(clips.length)} />
            <Row label="Duration" value={formatTimecode(summary?.duration ?? 0)} />
            <Row
              label="Output"
              value={summary ? `${summary.width} × ${summary.height}` : '—'}
            />
            <Row label="Format" value="MP4 · H.264 · AAC" />
          </dl>

          <div className="space-y-2">
            <div>
              <p className="mb-1 text-[10px] text-ink-3">Resolution</p>
              <div className="flex gap-1">
                {(
                  [
                    ['auto', 'Source'],
                    ['1080', '1080p'],
                    ['720', '720p'],
                    ['480', '480p'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={resolution === value}
                    onClick={() => setResolution(value)}
                    className={cn(
                      'flex-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                      resolution === value
                        ? 'border-accent/50 bg-accent-soft text-accent'
                        : 'border-line text-ink-3 hover:border-line-strong hover:text-ink',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1 text-[10px] text-ink-3">Quality</p>
              <div className="flex gap-1">
                {(Object.keys(EXPORT_QUALITY) as ExportQuality[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    title={EXPORT_QUALITY[value].hint}
                    aria-pressed={quality === value}
                    onClick={() => setQuality(value)}
                    className={cn(
                      'flex-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
                      quality === value
                        ? 'border-accent/50 bg-accent-soft text-accent'
                        : 'border-line text-ink-3 hover:border-line-strong hover:text-ink',
                    )}
                  >
                    {EXPORT_QUALITY[value].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {summary?.problems ? (
            <p className="rounded-lg border border-warn/25 bg-warn/[0.08] p-2.5 text-[11px] leading-relaxed text-warn/90">
              {summary.problems}
            </p>
          ) : null}

          {summary?.load.message ? (
            <p
              className={cn(
                'rounded-lg border p-2.5 text-[11px] leading-relaxed',
                summary.load.level === 'block'
                  ? 'border-bad/25 bg-bad/[0.08] text-bad/90'
                  : 'border-warn/25 bg-warn/[0.08] text-warn/90',
              )}
            >
              {summary.load.message}
            </p>
          ) : null}

          {busy ? (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between text-[11px]">
                <span className="text-ink-2">{phaseLabel(phase)}</span>
                <span className="tnum font-mono text-ink-3">
                  {phase === 'encoding' ? `${percent}%` : ''}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Export progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={phase === 'encoding' ? percent : undefined}
                aria-valuetext={phase === 'encoding' ? `${percent}%` : phaseLabel(phase)}
                className="h-1.5 overflow-hidden rounded-full bg-surface-3"
              >
                <div
                  className={cn(
                    'h-full rounded-full bg-gradient-to-r from-accent to-indigo transition-[width] duration-300',
                    phase !== 'encoding' && 'animate-pulse',
                  )}
                  style={{
                    width: phase === 'encoding' ? `${Math.max(2, percent)}%` : '100%',
                  }}
                />
              </div>
              <p className="text-[10px] leading-relaxed text-ink-3/80">
                Keep this tab open — a long clip can take a few minutes.
              </p>
            </div>
          ) : null}

          {phase === 'error' && error ? (
            <p className="rounded-lg border border-bad/25 bg-bad/[0.08] p-2.5 text-[11px] leading-relaxed text-bad/90">
              {error}
            </p>
          ) : null}

          {phase === 'cancelled' ? (
            <p className="rounded-lg border border-line bg-surface-2 p-2.5 text-[11px] leading-relaxed text-ink-2">
              Export cancelled. The encoder was stopped and its memory released.
            </p>
          ) : null}

          {phase === 'done' && result ? (
            <div className="rounded-lg border border-ok/25 bg-ok/[0.08] p-3">
              <p className="text-[11.5px] font-medium text-ok">Export complete</p>
              <p className="tnum mt-0.5 font-mono text-[10px] text-ok/70">
                {result.name} · {formatBytes(result.sizeBytes)}
              </p>
            </div>
          ) : null}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-line bg-surface-2/50 px-4 py-3">
          {phase === 'done' && result ? (
            <>
              <button
                type="button"
                onClick={reset}
                className="rounded-lg px-3 py-1.5 text-[11.5px] font-medium text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Export again
              </button>
              <a
                href={result.url}
                download={result.name}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-accent to-[#5b4df0] px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-[0_1px_0_0_rgba(255,255,255,0.18)_inset,0_6px_18px_-10px_rgba(109,94,252,0.9)] transition hover:brightness-110"
              >
                <DownloadIcon width={13} height={13} />
                Download MP4
              </a>
            </>
          ) : busy ? (
            <button
              type="button"
              onClick={cancel}
              className="rounded-lg border border-line px-3 py-1.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            >
              Cancel export
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-[11.5px] font-medium text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => void start({ resolution, quality })}
                disabled={
                  !summary ||
                  Boolean(summary.problems) ||
                  summary.load.level === 'block'
                }
                className="rounded-lg bg-gradient-to-b from-accent to-[#5b4df0] px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-[0_1px_0_0_rgba(255,255,255,0.18)_inset,0_6px_18px_-10px_rgba(109,94,252,0.9)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-2 disabled:text-ink-3 disabled:shadow-none"
              >
                {phase === 'error' || phase === 'cancelled' ? 'Try again' : 'Export MP4'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
