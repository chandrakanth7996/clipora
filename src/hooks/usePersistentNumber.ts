import { useCallback, useState } from 'react';

function read(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = Number(raw);
    return Number.isFinite(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

/** A number that survives a reload, used for panel sizes. */
export function usePersistentNumber(
  key: string,
  fallback: number,
): [number, (value: number) => void] {
  const [value, setValue] = useState(() => read(key, fallback));

  const update = useCallback(
    (next: number) => {
      setValue(next);
      try {
        window.localStorage.setItem(key, String(Math.round(next)));
      } catch {
        // Private mode or a full quota: keep the value in memory only.
      }
    },
    [key],
  );

  return [value, update];
}
