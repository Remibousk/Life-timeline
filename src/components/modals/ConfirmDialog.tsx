'use client';

import { useRef, useId } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/Button';
import { useDialogA11y } from '@/hooks/useDialogA11y';

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: 'danger' | 'warning' | 'info';
}

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
  variant = 'danger',
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useDialogA11y({
    isOpen,
    onClose: onCancel,
    containerRef: dialogRef,
  });

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div
        ref={dialogRef}
        className="bg-[var(--theme-elevation-medium)] rounded-[8px] shadow-2xl w-full max-w-md overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[var(--theme-border-neutral-default)] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertTriangle className="text-[var(--theme-icon-danger)]" size={24} />
            <h2 id={titleId} className="text-lg font-bold text-[var(--theme-text-default)]">
              {title}
            </h2>
          </div>
          <Button
            kind="icon-button"
            size="small"
            variant="text-subtle"
            onClick={onCancel}
            icon={<X size={16} />}
            aria-label="Close"
          />
        </div>

        <div className="p-6">
          <p className="text-[var(--theme-text-default)]">{message}</p>
        </div>

        <div className="px-6 py-4 bg-[var(--theme-elevation-medium)] flex gap-3 justify-end rounded-b-[8px]">
          <Button
            htmlType="button"
            onClick={onCancel}
            variant="secondary"
            size="small"
            className="px-4 py-2"
          >
            {cancelLabel}
          </Button>
          <Button
            htmlType="button"
            onClick={onConfirm}
            variant={
              variant === 'danger' ? 'danger' : variant === 'warning' ? 'tertiary' : 'primary'
            }
            size="small"
            className="px-4 py-2"
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
