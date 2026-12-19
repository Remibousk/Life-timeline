'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertCircle, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  overlay?: boolean;
  onDismiss?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Unhandled UI error caught by ErrorBoundary:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  handleDismiss = () => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onDismiss?.();
  };

  render() {
    if (this.state.hasError) {
      const card = (
        <div className="max-w-md w-full rounded-xl border border-[var(--theme-border-danger)] bg-[var(--theme-elevation-low)] p-6 shadow-xl">
          <div className="rounded-lg bg-[var(--theme-background-danger-default)] p-4 mb-4">
            <AlertCircle
              size={28}
              className="mx-auto mb-2 text-[var(--theme-icon-danger)]"
            />
            <h2 className="text-base font-semibold text-[var(--theme-text-high)] mb-1">
              {this.props.fallbackTitle || 'Something went wrong'}
            </h2>
            <p className="text-sm text-[var(--theme-text-danger)] break-words">
              {this.state.errorMessage}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            {this.props.onDismiss && (
              <Button
                variant="secondary"
                size="small"
                onClick={this.handleDismiss}
                icon={<X size={14} />}
              >
                Close
              </Button>
            )}
            <Button
              variant="secondary"
              size="small"
              onClick={this.handleReset}
              icon={<RotateCcw size={14} />}
            >
              Try again
            </Button>
            <Button
              variant="primary"
              size="small"
              onClick={() => window.location.reload()}
            >
              Reload page
            </Button>
          </div>
        </div>
      );

      if (this.props.overlay) {
        return (
          <div
            role="alertdialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-center"
          >
            {card}
          </div>
        );
      }

      return (
        <div
          role="alert"
          className="flex h-full min-h-[240px] flex-col items-center justify-center p-6 text-center bg-[var(--theme-elevation-default)]"
        >
          {card}
        </div>
      );
    }

    return this.props.children;
  }
}
