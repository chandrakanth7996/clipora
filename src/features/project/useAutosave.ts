import { useEffect, useRef, useState } from 'react';
import {
  clearProject,
  saveProject,
  toStoredAsset,
  type SaveOutcome,
} from '@/services/storage/projectStore';
import { referencedAssets } from '@/features/project/referencedAssets';
import { useEditorStore } from '@/store/editorStore';

export type AutosaveStatus = 'idle' | 'saving' | SaveOutcome;

const DEBOUNCE_MS = 1200;

/**
 * Writes the project to IndexedDB a moment after the user stops editing.
 * Autosave is best-effort: a failure never interrupts editing.
 */
export function useAutosave(): AutosaveStatus {
  const clips = useEditorStore((s) => s.clips);
  const assets = useEditorStore((s) => s.assets);
  const projectName = useEditorStore((s) => s.projectName);
  const aspectRatio = useEditorStore((s) => s.aspectRatio);
  const overlays = useEditorStore((s) => s.overlays);
  const music = useEditorStore((s) => s.music);
  const transitions = useEditorStore((s) => s.transitions);

  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const aliveRef = useRef(true);
  /**
   * Guards the first render: an empty store on page load is not "the user
   * deleted everything", and clearing here would wipe the saved project
   * before the restore offer has had a chance to read it.
   */
  const seenContentRef = useRef(false);
  if (clips.length > 0 || assets.length > 0) seenContentRef.current = true;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!seenContentRef.current) return;

    if (clips.length === 0 && assets.length === 0) {
      void clearProject();
      setStatus('idle');
      return;
    }

    const timer = window.setTimeout(() => {
      setStatus('saving');

      // Only persist assets something still points at. An audio file whose
      // music track was removed stays in memory (so undo can bring the track
      // back) but stops occupying storage.
      const persisted = referencedAssets(clips, music, assets);

      void saveProject({
        version: 2,
        savedAt: new Date().toISOString(),
        projectName,
        aspectRatio,
        clips,
        overlays,
        music,
        transitions,
        assets: persisted.map(toStoredAsset),
        mediaSaved: true,
      }).then((result) => {
        if (aliveRef.current) setStatus(result.outcome);
      });
    }, DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [aspectRatio, assets, clips, music, overlays, projectName, transitions]);

  return status;
}
