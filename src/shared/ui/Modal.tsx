import React, { useEffect } from 'react';
import { X } from '@phosphor-icons/react';
import clsx from 'clsx';

export interface ModalProps {
  open: boolean;
  onClose?: () => void;
  title: string;
  description?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  dismissible?: boolean;
  children: React.ReactNode;
}

const sizeMap = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  dismissible = true,
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open || !dismissible || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (dismissible && onClose && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx(
          'w-full bg-surface border border-hairline rounded-card shadow-paper-lg max-h-[90dvh] flex flex-col overflow-hidden',
          sizeMap[size]
        )}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-hairline">
          <div>
            <h2 id="modal-title" className="font-display text-xl font-semibold text-ink">
              {title}
            </h2>
            {description && <p className="text-sm text-muted mt-0.5">{description}</p>}
          </div>
          {dismissible && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="touch-target inline-flex items-center justify-center rounded-control text-muted hover:text-ink hover:bg-surface-alt transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
