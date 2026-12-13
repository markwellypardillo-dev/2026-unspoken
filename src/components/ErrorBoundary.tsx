import React, { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-screen flex items-center justify-center p-6 bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
          <div className="max-w-md w-full rounded-2xl surface-float p-6 text-center">
            <p className="font-mono-meta text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)] mb-2">
              2026 Unspoken
            </p>
            <h1 className="font-editorial text-2xl font-medium mb-2">
              Something interrupted the studio
            </h1>
            <p className="text-xs text-[var(--ink-secondary)] leading-relaxed mb-5">
              Your local diary entries remain safely saved on your device. Refresh to reconnect.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 rounded-xl bg-[var(--accent-primary)] text-white text-xs font-medium cursor-pointer"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
