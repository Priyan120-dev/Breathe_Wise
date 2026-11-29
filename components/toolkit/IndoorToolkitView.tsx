'use client';

import React, { useMemo, useState } from 'react';
import { ShieldAlert, Wind } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { Card } from '@/components/ui';
import { INDOOR_TOOLKIT_ITEMS, MEDICAL_HELP_NOTE } from '@/content/indoor-toolkit';
import type { BudgetLevel } from '@/types';

export function IndoorToolkitView(): React.ReactElement {
  const { aqiData, profile } = useBreatheWise();
  const [budgetFilter, setBudgetFilter] = useState<'all' | BudgetLevel>('all');
  const [concernFilter, setConcernFilter] = useState<'all' | 'pm25' | 'no2' | 'smog'>('all');

  const filteredItems = useMemo(() => {
    return INDOOR_TOOLKIT_ITEMS.filter((item) => {
      const budgetOk = budgetFilter === 'all' || item.budget === budgetFilter;
      const concernOk = concernFilter === 'all' || item.concerns.includes(concernFilter);
      return budgetOk && concernOk;
    });
  }, [budgetFilter, concernFilter]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Indoor Air Toolkit</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Evidence-based, safety-reviewed ways to keep indoor air cleaner during smog episodes.
        </p>
      </div>

      {/* Live Rules-Driven Ventilation Banner */}
      <Card className="border-[var(--accent)] bg-[var(--accent-soft)]">
        <div className="flex items-start gap-3">
          <Wind className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
              Current Ventilation Advice ({aqiData?.location.name ?? 'Your Area'})
            </p>
            <h2 className="mt-0.5 text-base font-semibold">
              {aqiData?.rules.ventilation.headline ?? 'Check outdoor AQI before opening windows'}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {aqiData?.rules.ventilation.detail ??
                'Open windows briefly during the lowest-AQI hours and keep them latched during peaks.'}
            </p>
            <p className="mt-2 text-xs text-[var(--text-muted)]">
              Tailored for your {profile.homeType} • Budget tier: {profile.budget}
            </p>
          </div>
        </div>
      </Card>

      {/* Filters */}
      <Card>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="budget-filter"
              className="block text-xs font-semibold uppercase text-[var(--text-muted)]"
            >
              Filter by budget
            </label>
            <select
              id="budget-filter"
              value={budgetFilter}
              onChange={(e) => setBudgetFilter(e.target.value as 'all' | BudgetLevel)}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="all">All budgets</option>
              <option value="free">Free (habits &amp; timing)</option>
              <option value="low">Low cost (N95 masks, DIY box-fan)</option>
              <option value="medium">Medium (True-HEPA purifier)</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="concern-filter"
              className="block text-xs font-semibold uppercase text-[var(--text-muted)]"
            >
              Filter by concern
            </label>
            <select
              id="concern-filter"
              value={concernFilter}
              onChange={(e) => setConcernFilter(e.target.value as 'all' | 'pm25' | 'no2' | 'smog')}
              className="mt-1 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-sm"
            >
              <option value="all">All indoor concerns</option>
              <option value="pm25">Fine particles (PM2.5)</option>
              <option value="no2">Cooking &amp; traffic gas (NO₂)</option>
              <option value="smog">Winter smog episodes</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Toolkit Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filteredItems.map((item) => (
          <Card key={item.id} className="flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-0.5 text-xs font-medium capitalize">
                  {item.budget} cost
                </span>
                <span className="text-xs capitalize text-[var(--text-muted)]">{item.category}</span>
              </div>
              <h2 className="mt-2 text-base font-semibold">{item.title}</h2>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{item.summary}</p>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm">
                {item.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </div>
            {item.cautionNote && (
              <p className="mt-3 rounded-lg border border-amber-600/30 bg-amber-50 p-2.5 text-xs text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
                {item.cautionNote}
              </p>
            )}
          </Card>
        ))}
      </div>

      {/* When to Seek Medical Help */}
      <Card className="border-rose-600/30 bg-rose-50/70 dark:bg-rose-950/30">
        <div className="flex items-start gap-3">
          <ShieldAlert
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-700 dark:text-rose-300"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold">When to Seek Medical Help</h2>
            <p className="mt-1 text-sm text-[var(--text-muted)]">{MEDICAL_HELP_NOTE}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
