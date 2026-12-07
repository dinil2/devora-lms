import React from 'react';
import clsx from 'clsx';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg';
  elevated?: boolean;
}

const padMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({
  padding = 'md',
  elevated = false,
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={clsx(
        'bg-surface border border-hairline rounded-card transition-colors',
        elevated ? 'shadow-paper-lg' : 'shadow-paper',
        padMap[padding],
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
