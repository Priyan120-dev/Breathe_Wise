'use client';

import React from 'react';
import { Bike, Leaf, ShieldCheck } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { Card, Skeleton, SuitabilityBadge } from '@/components/ui';

export function CommuteView(): React.ReactElement {
  const { aqiData, loadingAqi } = useBreatheWise();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Smart Commute &amp; Sustainable Choices
        </h1>
        <p className="text-sm text-[var(--text-muted)]">
          Ranked by our deterministic rules engine balancing your personal exposure and local urban
          emissions—without invented savings claims.
        </p>
      </div>

      {loadingAqi && !aqiData && (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      )}

      {aqiData && (
        <div className="space-y-3">
          {aqiData.rules.rankedCommuteOptions.map((opt) => (
            <Card key={opt.id}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--surface-muted)] font-mono-num text-xs font-bold">
                    #{opt.rank}
                  </span>
                  <h2 className="text-base font-semibold">{opt.title}</h2>
                </div>
                <SuitabilityBadge level={opt.suitability} />
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Exposure Trade-off
                  </p>
                  <p className="mt-1 text-xs">{opt.exposureTradeoff}</p>
                </div>
                <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                    <Leaf
                      className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    Environmental Benefit
                  </p>
                  <p className="mt-1 text-xs">{opt.environmentalBenefit}</p>
                </div>
                <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
                    <Bike className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    Accessibility &amp; Effort
                  </p>
                  <p className="mt-1 text-xs">{opt.accessibilityNote}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
