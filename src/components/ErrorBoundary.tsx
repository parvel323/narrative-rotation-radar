import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Narrative Rotation Radar boundary caught error:', error, info.componentStack);
  }

  private handleReset = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith('nrr_cache_')) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage restriction
    }
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="theme-aware flex min-h-screen items-center justify-center bg-[#0A0A0B] px-4 text-[#F4F4F5]">
          <div className="w-full max-w-md rounded-[6px] border border-[#1F1F23] bg-[#111113] p-6 text-center">
            <h1 className="text-base font-semibold text-[#F4F4F5]">
              Narrative Rotation Radar
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-[#8A8A93]">
              The dashboard encountered an unexpected display error. Clearing cached market snapshots usually resolves this right away.
            </p>
            {this.state.message && (
              <p className="mt-3 rounded-[6px] border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 font-mono text-[11px] text-[#EF4444]">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-5 inline-flex min-h-[38px] items-center justify-center rounded-[6px] bg-[#F5B841] px-4 py-2 text-xs font-semibold text-[#0A0A0B] transition-opacity hover:opacity-90 cursor-pointer"
            >
              Reset Cache &amp; Reload
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
