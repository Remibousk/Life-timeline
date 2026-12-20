'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Button,
} from '@remos/ui';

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

  renderActions() {
    return (
      <>
        {this.props.onDismiss && (
          <Button variant="secondary" size="sm" onClick={this.handleDismiss}>
            <X aria-hidden className="size-3.5" />
            Close
          </Button>
        )}
        <Button variant="secondary" size="sm" onClick={this.handleReset}>
          <RotateCcw aria-hidden className="size-3.5" />
          Try again
        </Button>
        <Button size="sm" onClick={() => window.location.reload()}>
          Reload page
        </Button>
      </>
    );
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle || 'Something went wrong';

    if (this.props.overlay) {
      return (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) this.handleDismiss();
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{title}</AlertDialogTitle>
              <AlertDialogDescription className="break-words text-danger-text">
                {this.state.errorMessage}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>{this.renderActions()}</AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      );
    }

    return (
      <div className="flex h-full min-h-[240px] flex-col items-center justify-center p-6">
        <Alert
          variant="danger"
          role="alert"
          className="w-full max-w-md"
          actions={this.renderActions()}
        >
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription className="break-words">{this.state.errorMessage}</AlertDescription>
        </Alert>
      </div>
    );
  }
}
