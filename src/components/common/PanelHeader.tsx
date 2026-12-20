import type { ReactNode } from 'react';

interface PanelHeaderProps {
  title: string;
  action?: ReactNode;
}

export function PanelHeader({ title, action }: PanelHeaderProps) {
  return (
    <div className="flex h-9 shrink-0 items-center justify-between border-b border-line px-3">
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
        {title}
      </h2>
      {action}
    </div>
  );
}
