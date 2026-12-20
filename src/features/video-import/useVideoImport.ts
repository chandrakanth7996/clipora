import { useCallback } from 'react';
import { ingestVideoFile } from '@/services/media/ingest';
import { validateFile } from '@/services/media/validate';
import { useEditorStore } from '@/store/editorStore';

export function useVideoImport() {
  const addAssets = useEditorStore((s) => s.addAssets);
  const setImporting = useEditorStore((s) => s.setImporting);
  const setImportError = useEditorStore((s) => s.setImportError);
  const importing = useEditorStore((s) => s.importing);
  const importError = useEditorStore((s) => s.importError);

  const importFiles = useCallback(
    async (input: FileList | File[]) => {
      const files = Array.from(input);
      if (files.length === 0) return;

      setImportError(null);
      setImporting(true);

      const warnings: string[] = [];

      try {
        for (const file of files) {
          const check = validateFile(file);
          if (check.ok && check.warning) warnings.push(check.warning);

          try {
            const asset = await ingestVideoFile(file);
            addAssets([asset]);
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : `Could not import ${file.name}.`;
            setImportError(message);
          }
        }
        if (warnings.length > 0) setImportError(warnings.join(' '));
      } finally {
        setImporting(false);
      }
    },
    [addAssets, setImportError, setImporting],
  );

  return { importFiles, importing, importError };
}
