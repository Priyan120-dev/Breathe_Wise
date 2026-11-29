'use client';

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, X } from 'lucide-react';
import type { SuitabilityLevel } from '@/types';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps): React.ReactElement {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
  const sizes = {
    sm: 'min-h-[40px] px-3 py-1.5 text-sm',
    md: 'min-h-[44px] px-4 py-2 text-sm',
  };
  const variants = {
    primary:
      'bg-[var(--accent)] text-white dark:text-slate-950 hover:bg-[var(--accent-hover)]',
    secondary:
      'bg-[var(--surface-muted)] text-[var(--text)] border border-[var(--border)] hover:opacity-90',
    ghost: 'bg-transparent text-[var(--text)] hover:bg-[var(--surface-muted)]',
    danger: 'bg-rose-700 text-white hover:bg-rose-800',
  };

  return (
    <button
      type={type}
      className={cn(base, sizes[size], variants[variant], className)}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLElement>): React.ReactElement {
  return (
    <section
      className={cn(
        'rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-xs',
        className,
      )}
      {...props}
    >
      {children}
    </section>
  );
}

export function SuitabilityBadge({
  level,
  compact = false,
}: {
  level: SuitabilityLevel;
  compact?: boolean;
}): React.ReactElement {
  if (level === 'good') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-950/60 dark:text-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Good' : 'Good — Low Risk'}</span>
      </span>
    );
  }
  if (level === 'caution') {
    return (
      <span className="pattern-caution inline-flex items-center gap-1.5 rounded-full border border-amber-700/40 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:border-amber-400/40 dark:bg-amber-950/60 dark:text-amber-200">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Caution' : 'Caution — Limit Exertion'}</span>
      </span>
    );
  }
  return (
    <span className="pattern-avoid inline-flex items-center gap-1.5 rounded-full border border-rose-700/40 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-900 dark:border-rose-400/40 dark:bg-rose-950/60 dark:text-rose-200">
      <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{compact ? 'Avoid' : 'Avoid — Stay Indoors'}</span>
    </span>
  );
}

export function Skeleton({ className }: { className?: string }): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-pulse rounded-lg bg-[var(--surface-muted)]', className)}
    />
  );
}

export function AlertBanner({
  tone = 'info',
  title,
  message,
  onRetry,
}: {
  tone?: 'info' | 'warning' | 'error';
  title: string;
  message: string;
  onRetry?: () => void;
}): React.ReactElement {
  const styles = {
    info: 'border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text)]',
    warning:
      'border-amber-600/40 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100',
    error: 'border-rose-600/40 bg-rose-50 text-rose-950 dark:bg-rose-950/40 dark:text-rose-100',
  };

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
        styles[tone],
      )}
    >
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-sm opacity-90">{message}</p>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </Button>
      )}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}): React.ReactElement | null {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      prevFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id="modal-title" className="text-lg font-semibold">
            {title}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dialog">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
