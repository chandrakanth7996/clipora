import type { ReactNode } from 'react';

interface PanelHeaderProps {
  title: string;
  action?: ReactNode;
}

export function PanelHeader({ title, action }: PanelHeaderProps) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between px-3.5">
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-3">{title}</h2>
      {action}
    </div>
  );
}
