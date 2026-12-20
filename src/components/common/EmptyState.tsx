import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  hint?: ReactNode;
}

export function EmptyState({ title, description, hint }: EmptyStateProps) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
      <p className="text-sm font-medium text-neutral-300">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-neutral-500">{description}</p>
      {hint ? <div className="mt-2">{hint}</div> : null}
    </div>
  );
}
