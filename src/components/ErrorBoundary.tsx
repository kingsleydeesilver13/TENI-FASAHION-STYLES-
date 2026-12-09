import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let parsedReason = this.state.message;
      try {
        const obj = JSON.parse(this.state.message) as { error?: string; path?: string; operationType?: string };
        if (obj.error) {
          parsedReason = `${obj.error}${obj.path ? ` (${obj.operationType || 'op'} on ${obj.path})` : ''}`;
        }
      } catch {
        // Use raw message
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAF6FF] dark:bg-[#0B0711] text-[#0D0814] dark:text-[#F7F1FF]">
          <div className="max-w-md w-full p-8 rounded-3xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] shadow-lg space-y-5 text-center">
            <div className="w-12 h-12 rounded-2xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-display text-2xl font-semibold">Something needs attention</h1>
              <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] break-words leading-relaxed">
                {parsedReason}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload TFS Store
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
