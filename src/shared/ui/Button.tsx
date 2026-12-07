import React from 'react';
import clsx from 'clsx';
import { CircleNotch } from '@phosphor-icons/react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-tea text-tea-fg hover:opacity-95 active:scale-[0.99] border border-transparent shadow-sm',
  secondary:
    'bg-surface text-ink border border-hairline hover:bg-surface-alt active:scale-[0.99]',
  ghost: 'bg-transparent text-ink hover:bg-surface-alt border border-transparent',
  danger:
    'bg-terracotta text-[#FFFBF2] hover:opacity-95 active:scale-[0.99] border border-transparent',
  accent:
    'bg-turmeric text-[#1B1A17] hover:opacity-95 active:scale-[0.99] border border-transparent font-semibold',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-[38px] px-3.5 text-sm gap-1.5',
  md: 'min-h-[44px] px-4.5 text-[15px] gap-2',
  lg: 'min-h-[50px] px-6 text-base gap-2.5',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      className,
      children,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={clsx(
          'inline-flex items-center justify-center rounded-control font-medium transition-all duration-150 select-none disabled:opacity-55 disabled:cursor-not-allowed px-4',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...rest}
      >
        {loading ? (
          <CircleNotch className="w-4 h-4 animate-spin shrink-0" weight="bold" aria-hidden />
        ) : (
          leftIcon && <span className="shrink-0 inline-flex">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!loading && rightIcon && <span className="shrink-0 inline-flex">{rightIcon}</span>}
      </button>
    );
  }
);

Button.displayName = 'Button';
