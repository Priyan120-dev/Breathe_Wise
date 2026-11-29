'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bike,
  CalendarClock,
  CheckSquare,
  Home,
  Info,
  MessageSquareHeart,
  Moon,
  ShieldCheck,
  Sun,
  UserCog,
  Wind,
} from 'lucide-react';
import { ProfileModal } from '@/components/layout/ProfileModal';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { Button, cn } from '@/components/ui';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', shortLabel: 'Air', icon: Home },
  { href: '/planner', label: 'Daily Planner', shortLabel: 'Plan', icon: CalendarClock },
  { href: '/toolkit', label: 'Indoor Toolkit', shortLabel: 'Indoor', icon: ShieldCheck },
  { href: '/commute', label: 'Smart Commute', shortLabel: 'Commute', icon: Bike },
  { href: '/assistant', label: 'AI Assistant', shortLabel: 'Ask AI', icon: MessageSquareHeart },
  { href: '/tracker', label: 'Habit Tracker', shortLabel: 'Habits', icon: CheckSquare },
  { href: '/about', label: 'About & Data', shortLabel: 'About', icon: Info },
] as const;

export function AppShell({ children }: { children: React.ReactNode }): React.ReactElement {
  const pathname = usePathname();
  const { location, profile, theme, toggleTheme, setProfileModalOpen } = useBreatheWise();

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:w-64 md:shrink-0 md:flex-col md:border-r md:border-[var(--border)] md:bg-[var(--surface)] md:p-4"
      >
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white dark:text-slate-950">
            <Wind className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">BreatheWise</p>
            <p className="text-xs text-[var(--text-muted)]">Urban Air Assistant</p>
          </div>
        </div>

        <nav className="mt-6 flex-1 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4">
          <Button
            variant="secondary"
            size="sm"
            className="w-full justify-start"
            onClick={() => setProfileModalOpen(true)}
          >
            <UserCog className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Profile
              {profile.sensitivities.length > 0 ? ` (${profile.sensitivities.length} sensitive)` : ''}
            </span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </Button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Mobile/Context Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 px-4 py-3 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white dark:text-slate-950 md:hidden">
              <Wind className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {location.name}
                {location.country ? `, ${location.country}` : ''}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                {profile.sensitivities.length > 0
                  ? 'Sensitive-group thresholds active'
                  : 'Standard household thresholds'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <Button
              variant="secondary"
              size="sm"
              aria-label="Edit household profile"
              onClick={() => setProfileModalOpen(true)}
            >
              <UserCog className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Toggle color theme"
              onClick={toggleTheme}
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-24 sm:px-6 md:pb-8"
        >
          {children}
        </main>

        <footer className="hidden border-t border-[var(--border)] px-6 py-4 text-xs text-[var(--text-muted)] md:block">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <p>
              Informational only — not medical advice. Air quality data from Open-Meteo (CAMS
              modelled).
            </p>
            <Link href="/about" className="underline hover:text-[var(--text)]">
              Methodology &amp; Privacy
            </Link>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-6 border-t border-[var(--border)] bg-[var(--surface)] md:hidden"
      >
        {NAV_ITEMS.slice(0, 6).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium',
                active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)]',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>

      <ProfileModal />
    </div>
  );
}
