import { useCallback, useEffect, useRef, useState } from 'react';
import { getFFmpeg, terminateFFmpeg } from '@/services/ffmpeg/client';
import { buildExportPlan, type ExportPlan } from '@/services/ffmpeg/exportPlan';
import { renderOverlayPng } from '@/services/text/render';
import type { FFmpeg } from '@ffmpeg/ffmpeg';
import { useEditorStore } from '@/store/editorStore';
import type { ExportQuality, ExportResolution } from '@/types/project';

export type ExportPhase =
  | 'idle'
  | 'loading'
  | 'reading'
  | 'encoding'
  | 'done'
  | 'error'
  | 'cancelled';

export interface ExportResult {
  url: string;
  name: string;
  sizeBytes: number;
}

const PHASE_LABEL: Record<ExportPhase, string> = {
  idle: '',
  loading: 'Loading the video engine…',
  reading: 'Reading clips…',
  encoding: 'Encoding…',
  done: 'Export complete',
  error: 'Export failed',
  cancelled: 'Export cancelled',
};

export function phaseLabel(phase: ExportPhase): string {
  return PHASE_LABEL[phase];
}

export function useExport() {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const projectName = useEditorStore((s) => s.projectName);
  const overlays = useEditorStore((s) => s.overlays);
  const music = useEditorStore((s) => s.music);
  const transitions = useEditorStore((s) => s.transitions);

  const [phase, setPhase] = useState<ExportPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExportResult | null>(null);

  const resultUrlRef = useRef<string | null>(null);
  const cancelledRef = useRef(false);

  const releaseResult = useCallback(() => {
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = null;
    }
  }, []);

  useEffect(() => releaseResult, [releaseResult]);

  // Do not let a refresh silently kill a long encode.
  useEffect(() => {
    const busy = phase === 'loading' || phase === 'reading' || phase === 'encoding';
    if (!busy) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [phase]);

  const reset = useCallback(() => {
    releaseResult();
    cancelledRef.current = false;
    setPhase('idle');
    setProgress(0);
    setError(null);
    setResult(null);
  }, [releaseResult]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    terminateFFmpeg();
    setPhase('cancelled');
    setProgress(0);
  }, []);

  const start = useCallback(
    async (settings: { resolution: ExportResolution; quality: ExportQuality }) => {
    releaseResult();
    cancelledRef.current = false;
    setResult(null);
    setError(null);
    setProgress(0);

    const outputName = fileNameFor(projectName);
    let plan: ExportPlan;
    try {
      plan = buildExportPlan(clips, assets, aspectRatio, {
        outputName,
        overlays,
        music,
        transitions,
        ...settings,
      });
    } catch (buildError) {
      setError(buildError instanceof Error ? buildError.message : 'Cannot export.');
      setPhase('error');
      return;
    }

    const logs: string[] = [];

    try {
      setPhase('loading');
      const ffmpeg = await getFFmpeg();
      if (cancelledRef.current) return;

      const onLog = ({ message }: { message: string }) => {
        logs.push(message);
        if (logs.length > 120) logs.shift();
      };
      ffmpeg.on('log', onLog);

      setPhase('reading');
      for (const input of plan.inputs) {
        const bytes = new Uint8Array(await input.asset.source.arrayBuffer());
        await ffmpeg.writeFile(input.name, bytes);
      }
      if (cancelledRef.current) return;

      if (plan.musicInput) {
        const bytes = new Uint8Array(await plan.musicInput.asset.source.arrayBuffer());
        await ffmpeg.writeFile(plan.musicInput.name, bytes);
      }
      if (cancelledRef.current) return;

      // Text is drawn here, in the browser, at the export resolution.
      for (const item of plan.overlayInputs) {
        const png = await renderOverlayPng(item.overlay, plan.width, plan.height);
        await ffmpeg.writeFile(item.name, png);
      }
      if (cancelledRef.current) return;

      // Ask the decoder what streams the file really has.
      const audioById = new Map<string, boolean>();
      for (const input of plan.inputs) {
        audioById.set(input.asset.id, await probeAudio(ffmpeg, input.name));
      }
      if (cancelledRef.current) return;

      plan = buildExportPlan(clips, assets, aspectRatio, {
        outputName,
        audioById,
        overlays,
        music,
        transitions,
        ...settings,
      });
      logs.length = 0;

      const onProgress = ({ progress: value }: { progress: number }) => {
        if (Number.isFinite(value)) {
          setProgress(Math.min(1, Math.max(0, value)));
        }
      };
      ffmpeg.on('progress', onProgress);

      setPhase('encoding');
      let code = 0;
      try {
        code = await ffmpeg.exec(plan.args);
      } finally {
        ffmpeg.off('progress', onProgress);
        ffmpeg.off('log', onLog);
      }
      if (cancelledRef.current) return;
      if (code !== 0) {
        throw new Error(explainFailure(logs));
      }

      const data = await ffmpeg.readFile(plan.outputName);
      const raw =
        typeof data === 'string' ? new TextEncoder().encode(data) : data;
      // Copy into a plain ArrayBuffer-backed view so Blob accepts it.
      const bytes = new Uint8Array(raw.byteLength);
      bytes.set(raw);
      const blob = new Blob([bytes], { type: 'video/mp4' });
      const url = URL.createObjectURL(blob);
      resultUrlRef.current = url;

      setResult({ url, name: plan.outputName, sizeBytes: blob.size });
      setProgress(1);
      setPhase('done');

      for (const input of plan.inputs) {
        await ffmpeg.deleteFile(input.name).catch(() => undefined);
      }
      for (const item of plan.overlayInputs) {
        await ffmpeg.deleteFile(item.name).catch(() => undefined);
      }
      if (plan.musicInput) {
        await ffmpeg.deleteFile(plan.musicInput.name).catch(() => undefined);
      }
      await ffmpeg.deleteFile(plan.outputName).catch(() => undefined);
    } catch (runError) {
      if (cancelledRef.current) return;
      const message =
        runError instanceof Error ? runError.message : String(runError);
      setError(
        message.includes('memory')
          ? 'The browser ran out of memory. Try exporting fewer or shorter clips.'
          : message || 'Export failed.',
      );
      setPhase('error');
    }
    },
    [aspectRatio, assets, clips, music, overlays, projectName, transitions, releaseResult],
  );

  return { phase, progress, error, result, start, cancel, reset };
}

/**
 * Runs a header-only pass over an input and reads the stream list from the
 * log. FFmpeg exits non-zero here because there is no output file; that is
 * expected and ignored.
 */
async function probeAudio(ffmpeg: FFmpeg, name: string): Promise<boolean> {
  let found = false;
  const onLog = ({ message }: { message: string }) => {
    if (/Stream #\d+:\d+.*: Audio:/.test(message)) found = true;
  };
  ffmpeg.on('log', onLog);
  try {
    await ffmpeg.exec(['-i', name]);
  } catch {
    // A decode error on the probe still leaves `found` at its detected value.
  } finally {
    ffmpeg.off('log', onLog);
  }
  return found;
}

function explainFailure(logs: string[]): string {
  const interesting = logs.filter((line) =>
    /error|invalid|no such|not found|matches no streams|unknown encoder/i.test(line),
  );
  const line = interesting[interesting.length - 1] ?? logs[logs.length - 1];
  return line
    ? `The encoder could not finish: ${line.trim()}`
    : 'The encoder could not finish.';
}

function fileNameFor(projectName: string): string {
  const slug =
    projectName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'clipora-project';
  return `${slug}.mp4`;
}
