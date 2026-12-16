import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught ErrorBoundary exception:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = 'An unexpected issue interrupted this view. Please reload to continue.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error) {
          friendly = 'Could not load requested data right now. Please sign in or reload the page.';
        }
      } catch {
        if (this.state.errorMessage && this.state.errorMessage.length < 180) {
          friendly = this.state.errorMessage;
        }
      }

      return (
        <div className="min-h-screen bg-[#FAFAF8] text-[#161615] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E5E1D8] rounded-xl p-8 space-y-4">
            <p className="text-xs font-mono text-[#B83B28]">h1 Publishing · Recovery</p>
            <h1 className="text-2xl font-serif font-semibold text-[#161615]">
              Something interrupted the reading room
            </h1>
            <p className="text-sm text-[#5A5751] leading-relaxed break-words">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#161615] text-white rounded-lg hover:bg-[#2A2A28] transition-colors whitespace-nowrap"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
