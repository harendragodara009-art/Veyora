import React from 'react';
import { Button } from './ui/button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    let message = 'An unexpected error interrupted rendering.';
    if (error instanceof Error) {
      try {
        const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
        if (parsed.error && parsed.operationType) {
          message = `Database ${parsed.operationType} error${parsed.path ? ` (${parsed.path})` : ''}: ${parsed.error}`;
        } else {
          message = error.message;
        }
      } catch {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    console.error('VEYORA ErrorBoundary captured error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F4EF] px-4 py-16">
          <div className="w-full max-w-lg border border-[#E2DDD3] bg-white p-8">
            <p className="font-mono-tabular text-xs text-[#8C2D2D]">VEYORA · Runtime Recovery</p>
            <h1 className="mt-3 font-display text-3xl font-medium text-[#172B3A]">
              Something Interrupted This View
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5B6066]">{this.state.message}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.reload();
                }}
              >
                Reload Application
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  this.setState({ hasError: false, message: '' });
                  window.location.assign('/');
                }}
              >
                Return Home
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
