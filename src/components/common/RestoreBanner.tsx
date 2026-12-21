import { useState } from 'react';

interface RestoreBannerProps {
  savedAt: string;
  clipCount: number;
  lostClips: number;
  onRestore: () => void;
  onDiscard: () => void;
}

function whenLabel(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return 'earlier';
  const minutes = Math.round((Date.now() - then) / 60000);
  if (minutes < 1) return 'moments ago';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export function RestoreBanner({
  savedAt,
  clipCount,
  lostClips,
  onRestore,
  onDiscard,
}: RestoreBannerProps) {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <div className="animate-in flex items-center gap-3 rounded-xl border border-accent/25 bg-accent/[0.08] px-3 py-2">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[12px] font-medium text-ink">
          Pick up where you left off
        </p>
        <p className="truncate text-[11px] text-ink-2">
          {clipCount} {clipCount === 1 ? 'clip' : 'clips'} saved {whenLabel(savedAt)}
          {lostClips > 0
            ? ` · ${lostClips} could not be restored, the media was too large to keep`
            : ''}
        </p>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setHidden(true);
            onDiscard();
          }}
          className="rounded-md px-2.5 py-1 text-[11px] font-medium text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
        >
          Start fresh
        </button>
        <button
          type="button"
          onClick={onRestore}
          className="rounded-md bg-accent px-2.5 py-1 text-[11px] font-semibold text-white transition hover:brightness-110"
        >
          Restore
        </button>
      </div>
    </div>
  );
}
