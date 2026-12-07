import { useEffect, useState } from 'react';

const THEME_KEY = 'devora_theme_v2';

export type ThemeMode = 'light' | 'dark';

export function applyTheme(theme: ThemeMode): void {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
}

export function getInitialTheme(): ThemeMode {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return 'dark';
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  return { theme, setTheme, toggleTheme };
}

export function getInitialDataSaver(): boolean {
  return false;
}

export function useDataSaver() {
  return {
    dataSaver: false,
    setDataSaver: () => {},
    toggleDataSaver: () => {},
  };
}

export function useHeavyMotionAllowed(): boolean {
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const smallScreen = window.innerWidth < 768;
    setAllowed(!reduced && !smallScreen);
  }, []);

  return allowed;
}
