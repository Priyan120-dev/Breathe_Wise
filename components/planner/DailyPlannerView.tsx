'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { HelpCircle, RefreshCw, Sparkles } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { AlertBanner, Button, Card, Skeleton, SuitabilityBadge } from '@/components/ui';
import type { PlanResponse } from '@/types';

const PREFERENCE_CHIPS = [
  'I must commute at 08:30',
  'I have a toddler',
  'I prefer indoor exercise today',
  'We have an older adult at home',
] as const;

export function DailyPlannerView(): React.ReactElement {
  const { aqiData, profile, loadingAqi, stationConfigured, stationComparison } = useBreatheWise();
  const [selectedPrefs, setSelectedPrefs] = useState<string[]>([]);
  const [plan, setPlan] = useState<PlanResponse | null>(null);
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showReiInfo, setShowReiInfo] = useState(false);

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
          <RefreshCw className={`h-4 w-4 ${loadingPlan ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Regenerate plan</span>
        </Button>
      </div>

      {/* Preference Chips */}
      <Card>
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
          Quick Constraints
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {PREFERENCE_CHIPS.map((chip) => {
            const active = selectedPrefs.includes(chip);
            return (
              <button
                key={chip}
                type="button"
                aria-pressed={active}
                onClick={() => togglePref(chip)}
                className={`min-h-[38px] cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-muted)]'
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </Card>

      {error && <AlertBanner tone="error" title="Planner error" message={error} onRetry={() => void fetchPlan(true)} />}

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
          <Card aria-labelledby="rei-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="rei-heading" className="text-base font-semibold">
                Relative Exposure Index (REI) Comparison
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowReiInfo((prev) => !prev)}
                aria-expanded={showReiInfo}
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>How is this calculated?</span>
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Your usual day</p>
                <p className="mt-1 font-mono-num text-2xl font-bold">
                  {plan.reiComparison.usualRei}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  ~{plan.reiComparison.usualMinutesOutdoors} min outdoors
                </p>
              </div>
              <div className="rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] p-3">
                <p className="text-xs font-semibold text-[var(--accent)]">Suggested day</p>
                <p className="mt-1 font-mono-num text-2xl font-bold text-[var(--accent)]">
                  {plan.reiComparison.suggestedRei}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  ~{plan.reiComparison.suggestedMinutesOutdoors} min outdoors
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Relative difference</p>
                <p className="mt-1 font-mono-num text-2xl font-bold">
                  {plan.reiComparison.percentChange <= 0
                    ? `${plan.reiComparison.percentChange}%`
                    : `+${plan.reiComparison.percentChange}%`}
                </p>
                <p className="text-xs text-[var(--text-muted)]">Indicative comparison only</p>
              </div>
            </div>

            {showReiInfo && (
              <p className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
                {plan.reiComparison.disclaimer}
              </p>
            )}
          </Card>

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
