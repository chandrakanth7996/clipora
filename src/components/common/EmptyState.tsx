import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  hint?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, hint, icon }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2.5 px-8 text-center">
      {icon ? (
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent">
          {icon}
        </span>
      ) : null}
      <p className="text-[13px] font-semibold text-ink">{title}</p>
      <p className="max-w-[34ch] text-[12px] leading-relaxed text-ink-3">{description}</p>
      {hint ? <div className="mt-1 text-[11px] text-ink-3/80">{hint}</div> : null}
    </div>
  );
}
