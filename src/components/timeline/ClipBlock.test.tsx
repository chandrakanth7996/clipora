import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ClipBlock } from '@/components/timeline/ClipBlock';
import type { Clip, MediaAsset } from '@/types/project';

const asset: MediaAsset = {
  id: 'a1',
  name: 'holiday.mp4',
  mimeType: 'video/mp4',
  sizeBytes: 1000,
  durationSec: 10,
  width: 1920,
  height: 1080,
  hasAudio: true,
  source: new Blob(['x']),
  objectUrl: 'blob:a1',
  posterUrl: '',
};

const clip: Clip = {
  id: 'c1',
  assetId: 'a1',
  sourceInSec: 2,
  sourceOutSec: 7,
};

function renderBlock(overrides: Partial<Parameters<typeof ClipBlock>[0]> = {}) {
  const props = {
    clip,
    asset,
    leftPercent: 0,
    widthPercent: 50,
    selected: false,
    dragging: false,
    onSelect: vi.fn(),
    onBodyPointerDown: vi.fn(),
    onTrimStartPointerDown: vi.fn(),
    onTrimEndPointerDown: vi.fn(),
    ...overrides,
  };
  render(<ClipBlock {...props} />);
  return props;
}

describe('ClipBlock', () => {
  it('shows the source name and the trimmed range', () => {
    renderBlock();
    expect(screen.getByText('holiday.mp4')).toBeInTheDocument();
    expect(screen.getByText('0:02 → 0:07')).toBeInTheDocument();
  });

  it('exposes exact values for the timeline maths', () => {
    renderBlock();
    const block = screen.getByRole('button', { name: /holiday\.mp4/ });
    expect(block).toHaveAttribute('data-in', '2.000');
    expect(block).toHaveAttribute('data-out', '7.000');
    expect(block).toHaveAttribute('data-duration', '5.000');
  });

  it('marks itself pressed when selected', () => {
    renderBlock({ selected: true });
    expect(screen.getByRole('button', { name: /holiday\.mp4/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('selects on Enter so the timeline is keyboard reachable', async () => {
    const props = renderBlock();
    const block = screen.getByRole('button', { name: /holiday\.mp4/ });
    block.focus();
    await userEvent.keyboard('{Enter}');
    expect(props.onSelect).toHaveBeenCalled();
  });

  it('falls back to a label when the media is missing', () => {
    renderBlock({ asset: undefined });
    expect(screen.getByText('Missing media')).toBeInTheDocument();
  });
});
