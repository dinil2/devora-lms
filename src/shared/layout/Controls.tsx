import { Moon, Sun } from '@phosphor-icons/react';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/shared/lib/motionPrefs';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'light' ? t('common.darkMode') : t('common.lightMode')}
      className="touch-target inline-flex items-center justify-center gap-1.5 px-3 rounded-full border border-hairline bg-surface hover:bg-surface-alt text-ink text-xs font-semibold transition-colors shadow-sm"
    >
      {theme === 'light' ? (
        <Moon className="w-4 h-4" weight="duotone" />
      ) : (
        <Sun className="w-4 h-4 text-turmeric" weight="duotone" />
      )}
      {!compact && (
        <span className="hidden sm:inline">
          {theme === 'light' ? t('common.darkMode') : t('common.lightMode')}
        </span>
      )}
    </button>
  );
}

// Removed from UI per user request
export function DataSaverToggle(_props: { compact?: boolean }) {
  return null;
}

// Removed from UI per user request (English-only)
export function LanguageSwitcher() {
  return null;
}
