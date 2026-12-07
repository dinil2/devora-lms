import React from 'react';
import clsx from 'clsx';
import { WarningCircle } from '@phosphor-icons/react';
import { Button } from './Button';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={clsx('animate-pulse rounded-control bg-surface-alt/90', className)}
      aria-hidden="true"
    />
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 border border-dashed border-hairline rounded-card bg-surface/50">
      {icon && <div className="text-muted mb-3">{icon}</div>}
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="text-sm text-muted max-w-md mt-1.5">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Could not load this section',
  message,
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center text-center py-10 px-6 border border-terracotta/30 rounded-card bg-terracotta/5"
    >
      <WarningCircle className="w-8 h-8 text-terracotta mb-2" weight="duotone" />
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      {message && <p className="text-sm text-muted max-w-md mt-1">{message}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </div>
  );
}
