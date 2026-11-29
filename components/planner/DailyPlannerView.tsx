'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { AlertBanner, Button, Card, Skeleton, SuitabilityBadge } from '@/components/ui';
import { PlannerPreferencesCard } from '@/components/planner/PlannerPreferencesCard';
import { ReiComparisonCard } from '@/components/planner/ReiComparisonCard';
import type { PlanResponse } from '@/types';

export function DailyPlannerView(): React.ReactElement {
  const { aqiData, profile, loadingAqi, stationConfigured, stationComparison } = useBreatheWise();
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>([]);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cacheKey = useMemo(() => {
    if (!aqiData) return null;
    const dateKey = new Date().toISOString().slice(0, 10);
    return `bw_plan_${aqiData.location.latitude}_${aqiData.location.longitude}_${dateKey}_${JSON.stringify(profile)}_${selectedPrefs.join('|')}`;
  }, [aqiData, profile, selectedPrefs]);

  const fetchPlan = useCallback(
    async (bypassCache = false) => {
      if (!aqiData || !cacheKey) return;
      if (!bypassCache && typeof window !== 'undefined') {
        const cached = window.sessionStorage.getItem(cacheKey);
        if (cached) {
          try {
            setPlan(JSON.parse(cached) as PlanResponse);
            return;
          } catch {
            // Ignore corrupt session cache
          }
        }
      }

      setLoadingPlan(true);
      setError(null);
      try {
        const res = await fetch('/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            location: aqiData.location,
            profile,
            preferences: selectedPrefs,
            currentUsAqi: aqiData.current.usAqi,
            hourlySummary: aqiData.hourly.slice(0, 24).map((h) => ({
              hourLabel: h.hourLabel,
              usAqi: h.usAqi,
              suitability: h.suitability,
              temperatureC: h.temperatureC,
              windKmh: h.windKmh,
            })),
            bestWindow: aqiData.rules.bestOutdoorWindow
              ? `${aqiData.rules.bestOutdoorWindow.startHour}–${aqiData.rules.bestOutdoorWindow.endHour}`
              : null,
            worstWindow: aqiData.rules.worstOutdoorWindow
              ? `${aqiData.rules.worstOutdoorWindow.startHour}–${aqiData.rules.worstOutdoorWindow.endHour}`
              : null,
            ventilationHeadline: aqiData.rules.ventilation.headline,
            dataAsOf: aqiData.dataAsOf,
            isDemo: aqiData.isDemo,
            ...(stationConfigured && stationComparison ? { stationComparison } : {}),
          }),
        });
        if (!res.ok) {
          const errJson = (await res.json().catch(() => null)) as {
            error?: { message?: string };
          } | null;
          throw new Error(errJson?.error?.message ?? 'Failed to generate daily plan.');
        }
        const data = (await res.json()) as PlanResponse;
        setPlan(data);
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem(cacheKey, JSON.stringify(data));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate plan.');
      } finally {
        setLoadingPlan(false);
      }
    },
    [aqiData, cacheKey, profile, selectedPrefs, stationConfigured, stationComparison],
  );

  useEffect(() => {
    if (aqiData) {
      void fetchPlan(false);
    }
  }, [aqiData, fetchPlan]);

  const togglePref = (chip: string) => {
    setSelectedPrefs((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip],
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Daily Planner</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Deterministic rules select your cleanest windows; AI personalizes the schedule.
          </p>
        </div>
        <Button
          onClick={() => void fetchPlan(true)}
          disabled={loadingPlan || loadingAqi || !aqiData}
        >
          <RefreshCw
            className={`h-4 w-4 ${loadingPlan ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Regenerate plan</span>
        </Button>
      </div>

      {/* Screen reader live notification region for plan generation */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {loadingPlan
          ? 'Generating your personalized air quality schedule...'
          : plan
            ? 'Daily air quality schedule loaded.'
            : ''}
      </div>

      {/* Preference Chips */}
      <PlannerPreferencesCard selectedPrefs={selectedPrefs} onTogglePref={togglePref} />

      {error && (
        <AlertBanner
          tone="error"
          title="Planner error"
          message={error}
          onRetry={() => void fetchPlan(true)}
        />
      )}

      {(loadingPlan || (loadingAqi && !plan)) && (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      )}

      {plan && !loadingPlan && (
        <>
          {/* Summary + Mode Badge */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                {plan.badgeLabel}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                Generated {new Date(plan.generatedAt).toLocaleTimeString()}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed">{plan.summary}</p>
          </Card>

          {/* REI Comparison Card */}
          <ReiComparisonCard reiComparison={plan.reiComparison} />

          {/* Hour-by-Hour Timeline */}
          <div className="space-y-3" aria-label="Daily schedule slots">
            {plan.slots.map((slot, idx) => (
              <Card key={`${slot.timeRange}-${idx}`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-mono-num text-xs font-semibold text-[var(--accent)]">
                      {slot.timeRange}
                    </p>
                    <h3 className="text-base font-semibold">{slot.activity}</h3>
                  </div>
                  <SuitabilityBadge level={slot.suitability} />
                </div>
                <p className="mt-2 text-sm text-[var(--text-muted)]">{slot.guidance}</p>
                {slot.indoorAlternative && (
                  <p className="mt-2 rounded-lg bg-[var(--surface-muted)] px-3 py-2 text-xs">
                    <span className="font-semibold">Indoor alternative: </span>
                    {slot.indoorAlternative}
                  </p>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
