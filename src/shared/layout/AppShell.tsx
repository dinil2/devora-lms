import React from 'react';
import { NavLink, Link } from 'react-router-dom';
import { SignOut } from '@phosphor-icons/react';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';
import { BRAND } from '@/config/brand';
import { LotusMark } from '@/shared/ui/CeylonMotifs';
import { DataSaverToggle, LanguageSwitcher, ThemeToggle } from './Controls';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  mobile?: boolean;
}

export interface AppShellProps {
  brandName?: string;
  brandLogoUrl?: string | null;
  brandHomePath?: string;
  subtitle?: string;
  userName?: string;
  userRoleLabel?: string;
  navItems: NavItem[];
  onSignOut: () => void;
  children: React.ReactNode;
}

export function AppShell({
  brandName = BRAND.name,
  brandLogoUrl,
  brandHomePath = '/',
  subtitle,
  userName,
  userRoleLabel,
  navItems,
  onSignOut,
  children,
}: AppShellProps) {
  const { t } = useTranslation();
  const mobileItems = navItems.filter((i) => i.mobile !== false).slice(0, 5);

  return (
    <div className="min-h-dvh bg-paper text-ink flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 flex-col border-r border-hairline bg-surface sticky top-0 h-dvh">
        <div className="p-5 border-b border-hairline flex items-center gap-3">
          <Link to={brandHomePath} className="flex items-center gap-3 min-w-0">
            {brandLogoUrl ? (
              <img
                src={brandLogoUrl}
                alt={brandName}
                className="w-10 h-10 rounded-control object-cover border border-hairline shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-control bg-tea text-tea-fg flex items-center justify-center shrink-0">
                <LotusMark className="w-6 h-6" />
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-semibold text-base leading-tight truncate">
                {brandName}
              </p>
              {subtitle && <p className="text-xs text-muted truncate mt-0.5">{subtitle}</p>}
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 min-h-[44px] px-3.5 rounded-control text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-tea text-tea-fg'
                    : 'text-muted hover:text-ink hover:bg-surface-alt'
                )
              }
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-hairline space-y-3">
          {userName && (
            <div className="px-1">
              <p className="text-sm font-semibold truncate">{userName}</p>
              {userRoleLabel && <p className="text-xs text-muted">{userRoleLabel}</p>}
            </div>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="w-full min-h-[44px] px-3.5 rounded-control border border-hairline bg-surface hover:bg-terracotta/10 hover:text-terracotta hover:border-terracotta/30 flex items-center gap-2.5 text-sm font-medium text-muted transition-colors"
          >
            <SignOut className="w-4 h-4" />
            <span>{t('common.signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Bar */}
        <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-sm border-b border-hairline px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 md:hidden min-w-0">
            {brandLogoUrl ? (
              <img
                src={brandLogoUrl}
                alt={brandName}
                className="w-8 h-8 rounded-control object-cover border border-hairline shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-control bg-tea text-tea-fg flex items-center justify-center shrink-0">
                <LotusMark className="w-5 h-5" />
              </div>
            )}
            <span className="font-display font-semibold text-base truncate">{brandName}</span>
          </div>

          <div className="hidden md:block text-sm text-muted truncate">
            {subtitle || BRAND.tagline}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher />
            <DataSaverToggle compact />
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onSignOut}
              aria-label={t('common.signOut')}
              className="md:hidden touch-target inline-flex items-center justify-center rounded-control border border-hairline bg-surface text-muted hover:text-terracotta"
            >
              <SignOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Navigation (44px+ touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-hairline px-1 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5">
          {mobileItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'min-h-[56px] flex flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors',
                  isActive ? 'text-tea' : 'text-muted'
                )
              }
            >
              <span className="shrink-0">{item.icon}</span>
              <span className="truncate max-w-full">{item.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
