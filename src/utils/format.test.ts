import { describe, expect, it } from 'vitest';
import { formatBytes, formatTimecode } from '@/utils/format';

describe('formatTimecode', () => {
  it('pads seconds', () => {
    expect(formatTimecode(0)).toBe('0:00');
    expect(formatTimecode(5)).toBe('0:05');
    expect(formatTimecode(75)).toBe('1:15');
  });

  it('floors partial seconds', () => {
    expect(formatTimecode(4.97)).toBe('0:04');
  });

  it('survives bad input', () => {
    expect(formatTimecode(Number.NaN)).toBe('0:00');
    expect(formatTimecode(-10)).toBe('0:00');
  });
});

describe('formatBytes', () => {
  it('scales through the units', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
