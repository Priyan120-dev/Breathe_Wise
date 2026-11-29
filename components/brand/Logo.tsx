import React from 'react';

function joinClasses(...classes: Array<string | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export interface LogoProps {
  variant?: 'mark' | 'full';
  size?: number;
  className?: string;
  decorative?: boolean;
}

function ExposureDialSvg({
  size,
  decorative,
  className,
}: {
  size: number;
  decorative: boolean;
  className?: string;
}): React.ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'BreatheWise logo'}
      aria-hidden={decorative ? true : undefined}
      className={joinClasses('shrink-0 text-[var(--accent)]', className)}
    >
      {!decorative && <title>BreatheWise logo</title>}
      <g stroke="currentColor" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 17.15 46.85 A 21 21 0 0 1 11.08 30.17" />
        <path d="M 11.81 26.21 A 21 21 0 0 1 22.14 13.46" />
        <path d="M 26.56 11.72 A 21 21 0 0 1 41.53 13.29" />
        <path d="M 46.32 16.64 A 21 21 0 0 1 52.74 28.71" />
        <path d="M 52.61 36.01 A 21 21 0 0 1 46.85 46.85" />
        <path d="M 46.85 46.85 C 41.5 52.2 33.8 47.5 32 36" />
      </g>
      <circle cx="32" cy="34.5" r="3.8" fill="currentColor" />
    </svg>
  );
}

export function Logo({
  variant = 'full',
  size = 32,
  className,
  decorative = false,
}: LogoProps): React.ReactElement {
  if (variant === 'mark') {
    return <ExposureDialSvg size={size} decorative={decorative} className={className} />;
  }

  return (
    <span className={joinClasses('inline-flex items-center gap-2.5', className)}>
      <ExposureDialSvg size={size} decorative={true} />
      <span className="text-base font-bold tracking-tight text-[var(--text)]">BreatheWise</span>
    </span>
  );
}
