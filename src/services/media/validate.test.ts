import { describe, expect, it } from 'vitest';
import {
  HARD_MAX_BYTES,
  SOFT_MAX_BYTES,
  validateFile,
} from '@/services/media/validate';

function file(name: string, type: string, size: number): File {
  const blob = new Blob([new Uint8Array(Math.min(size, 8))], { type });
  Object.defineProperty(blob, 'size', { value: size });
  Object.defineProperty(blob, 'name', { value: name });
  return blob as File;
}

describe('validateFile', () => {
  it('accepts an mp4', () => {
    expect(validateFile(file('a.mp4', 'video/mp4', 1024)).ok).toBe(true);
  });

  it('accepts a quicktime file', () => {
    expect(validateFile(file('a.mov', 'video/quicktime', 1024)).ok).toBe(true);
  });

  it('accepts by extension when the browser reports no type', () => {
    expect(validateFile(file('a.mov', '', 1024)).ok).toBe(true);
  });

  it('rejects a text file renamed to a video extension only if the type is wrong', () => {
    const result = validateFile(file('notes.txt', 'text/plain', 100));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not a supported video/i);
  });

  it('rejects an empty file', () => {
    const result = validateFile(file('a.mp4', 'video/mp4', 0));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/empty/i);
  });

  it('warns above the soft limit but still accepts', () => {
    const result = validateFile(file('a.mp4', 'video/mp4', SOFT_MAX_BYTES + 1));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.warning).toMatch(/over/i);
  });

  it('refuses above the hard limit', () => {
    const result = validateFile(file('a.mp4', 'video/mp4', HARD_MAX_BYTES + 1));
    expect(result.ok).toBe(false);
  });
});
