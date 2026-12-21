import type { ReactNode } from 'react';

interface PanelHeaderProps {
  title: string;
  action?: ReactNode;
}

export function PanelHeader({ title, action }: PanelHeaderProps) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between px-3">
      <h2 className="text-[10px] font-semibold uppercase tracking-[0.09em] text-ink-3">
        {title}
      </h2>
      {action}
    </div>
  );
}
