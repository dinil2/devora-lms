import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle, WarningCircle, Info, X } from '@phosphor-icons/react';
import clsx from 'clsx';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  push: (message: string, tone?: ToastTone) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev, { id, tone, message }]);
      window.setTimeout(() => dismiss(id), 4500);
    },
    [dismiss]
  );

  const value: ToastContextValue = {
    push,
    success: (m) => push(m, 'success'),
    error: (m) => push(m, 'error'),
    info: (m) => push(m, 'info'),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-20 md:bottom-6 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className={clsx(
              'pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-card border shadow-paper-lg bg-surface text-ink text-sm',
              item.tone === 'success' && 'border-tea/40',
              item.tone === 'error' && 'border-terracotta/50',
              item.tone === 'info' && 'border-hairline'
            )}
          >
            {item.tone === 'success' && (
              <CheckCircle className="w-5 h-5 text-tea shrink-0 mt-0.5" weight="fill" />
            )}
            {item.tone === 'error' && (
              <WarningCircle className="w-5 h-5 text-terracotta shrink-0 mt-0.5" weight="fill" />
            )}
            {item.tone === 'info' && (
              <Info className="w-5 h-5 text-turmeric shrink-0 mt-0.5" weight="fill" />
            )}
            <p className="flex-1 leading-snug">{item.message}</p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="text-muted hover:text-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
