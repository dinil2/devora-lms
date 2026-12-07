import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import '@/i18n';
import '@/styles/tokens.css';
import { applyTheme, getInitialDataSaver, getInitialTheme } from '@/shared/lib/motionPrefs';
import { ToastProvider } from '@/shared/ui/Toast';
import { AuthProvider } from '@/features/auth/AuthContext';
import { App } from './App';

applyTheme(getInitialTheme());
document.documentElement.setAttribute('data-saver', String(getInitialDataSaver()));

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
