'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Flame, HelpCircle, Trash2 } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { Button, Card } from '@/components/ui';
import { DEFAULT_HABITS } from '@/content/habits';
import { exportAllLocalData, loadHabitLog, saveHabitLog } from '@/lib/storage';
import type { HabitLog } from '@/types';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getLast7Days(): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - i);
    days.push(dt.toISOString().slice(0, 10));
  }
  return days;
}

export function HabitTrackerView(): React.ReactElement {
  const { resetAllData } = useBreatheWise();
  const [log, setLog] = useState<HabitLog>({});
  const [showCalc, setShowCalc] = useState(false);
  const today = getTodayIso();

  useEffect(() => {
    setLog(loadHabitLog());
  }, []);

  const todayDone = log[today] ?? [];

  const toggleHabit = (habitId: string) => {
    setLog((prev) => {
      const current = prev[today] ?? [];
      const nextDay = current.includes(habitId)
        ? current.filter((id) => id !== habitId)
        : [...current, habitId];
      const nextLog = { ...prev, [today]: nextDay };
      saveHabitLog(nextLog);
      return nextLog;
    });
  };

  const last7 = useMemo(() => getLast7Days(), []);
  const weeklyCounts = useMemo(
    () => last7.map((d) => ({ date: d, count: (log[d] ?? []).length })),
    [last7, log],
  );
  const totalWeekly = weeklyCounts.reduce((acc, d) => acc + d.count, 0);

  const streak = useMemo(() => {
    let s = 0;
    for (let i = 0; i < 30; i++) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      if ((log[key] ?? []).length > 0) {
        s++;
      } else if (i > 0) {
        break;
      }
    }
    return s;
  }, [log]);

  const handleExport = () => {
    const json = exportAllLocalData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `breathewise-data-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    resetAllData();
    setLog({});
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Impact &amp; Habit Tracker</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Track daily low-emission &amp; indoor-protection actions locally in your browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export JSON</span>
          </Button>
          <Button variant="danger" size="sm" onClick={handleClear}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Clear all my data</span>
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-xs text-[var(--text-muted)]">Completed Today</p>
          <p className="mt-1 font-mono-num text-2xl font-bold">
            {todayDone.length} / {DEFAULT_HABITS.length}
          </p>
        </Card>
        <Card>
          <p className="text-xs text-[var(--text-muted)]">7-Day Action Count</p>
          <p className="mt-1 font-mono-num text-2xl font-bold">{totalWeekly}</p>
        </Card>
        <Card>
          <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
            <Flame className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Active Streak
          </p>
          <p className="mt-1 font-mono-num text-2xl font-bold">{streak} days</p>
        </Card>
      </div>

      {/* Today's Checklist */}
      <Card aria-labelledby="checklist-heading">
        <h2 id="checklist-heading" className="text-base font-semibold">
          Today’s Low-Emission &amp; Protection Habits ({today})
        </h2>
        <div className="mt-3 space-y-2">
          {DEFAULT_HABITS.map((habit) => {
            const checked = todayDone.includes(habit.id);
            return (
              <label
                key={habit.id}
                className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-lg border border-[var(--border)] p-3 hover:bg-[var(--surface-muted)]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleHabit(habit.id)}
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium">{habit.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">{habit.description}</p>
                  <p className="mt-1 text-xs text-[var(--accent)]">{habit.reiImpactNote}</p>
                </div>
              </label>
            );
          })}
        </div>
      </Card>

      {/* Weekly Bar Chart + How We Calculate */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">7-Day Habit Consistency</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowCalc((prev) => !prev)}
            aria-expanded={showCalc}
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>How we calculate</span>
          </Button>
        </div>

        <svg
          role="img"
          aria-label="7-day completed habits bar chart"
          viewBox="0 0 420 140"
          className="mt-3 h-36 w-full max-w-md"
        >
          {weeklyCounts.map((day, idx) => {
            const barH = Math.max(6, Math.round((day.count / DEFAULT_HABITS.length) * 90));
            const x = 16 + idx * 56;
            const y = 105 - barH;
            return (
              <g key={day.date}>
                <title>
                  {day.date}: {day.count} habits
                </title>
                <rect
                  x={x}
                  y={y}
                  width={34}
                  height={barH}
                  rx={5}
                  fill="var(--accent)"
                  opacity={day.count > 0 ? 0.9 : 0.2}
                />
                <text
                  x={x + 17}
                  y={124}
                  textAnchor="middle"
                  fontSize="10"
                  fill="currentColor"
                  opacity={0.75}
                >
                  {day.date.slice(5)}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Accessible screen-reader & high-contrast data table alternative */}
        <div className="sr-only">
          <table aria-label="7-day completed habits data">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Completed Habits</th>
              </tr>
            </thead>
            <tbody>
              {weeklyCounts.map((day) => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  <td>
                    {day.count} of {DEFAULT_HABITS.length} habits
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Notice: Counts and Relative Exposure Index (REI) estimates are indicative comparisons, not
          scientific measurements. All data stays in your browser&apos;s localStorage.
        </p>

        {showCalc && (
          <div className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
            <p className="font-semibold text-[var(--text)]">Transparent Calculation</p>
            <p className="mt-1">
              • Habit counts sum your checked actions per local calendar day.
              <br />• Streaks count consecutive days with at least 1 completed action.
              <br />• REI (shown in the Daily Planner) sums (minutes outdoors / 60 × US AQI category
              weight 1–6) across scheduled segments.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
