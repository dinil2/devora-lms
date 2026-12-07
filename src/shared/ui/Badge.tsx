import React from 'react';
import clsx from 'clsx';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-surface-alt text-muted border-hairline',
  success: 'bg-tea/12 text-tea border-tea/25',
  warning: 'bg-turmeric/15 text-[#8A5F00] dark:text-turmeric border-turmeric/35',
  danger: 'bg-terracotta/12 text-terracotta border-terracotta/30',
  accent: 'bg-tea text-tea-fg border-transparent',
};

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
