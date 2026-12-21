import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * A crash in the editor should leave a readable panel, not a blank page.
 * Nothing here touches the user's files — they are still in memory.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Clipora crashed:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="grid h-full place-items-center bg-surface-0 p-8">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface-1 p-6">
          <h1 className="text-[15px] font-semibold text-ink">
            Something broke in the editor
          </h1>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-2">
            Your videos were never uploaded, so nothing has left this device.
            Reloading starts a fresh project — the imported files will need to be
            added again.
          </p>

          <pre className="mt-3 max-h-32 overflow-auto rounded-lg bg-black/40 p-2.5 font-mono text-[10px] leading-relaxed text-ink-3">
            {error.message}
          </pre>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="rounded-lg px-3 py-1.5 text-[12px] font-medium text-ink-3 transition-colors hover:bg-white/[0.06] hover:text-ink"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-gradient-to-b from-accent to-[#5b4df0] px-3 py-1.5 text-[12px] font-semibold text-white transition hover:brightness-110"
            >
              Reload the editor
            </button>
          </div>
        </div>
      </div>
    );
  }
}
