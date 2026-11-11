"use client";

import React from "react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onRetry?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class AxesBuilderErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "Unexpected error inside Axes Builder.",
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onRetry?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="rounded-xl border border-[#b98390] bg-[#dfc5cc] p-6 text-red-900 space-y-3"
          role="alert"
        >
          <h2 className="text-base font-bold">Axes Builder encountered a runtime error</h2>
          <p className="text-xs leading-relaxed">{this.state.errorMessage}</p>
          <button
            type="button"
            onClick={this.handleReset}
            className="px-3 py-1.5 rounded-lg bg-[#000000] text-[#e1dde7] text-xs font-semibold hover:bg-neutral-800"
          >
            Reload Editor
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
