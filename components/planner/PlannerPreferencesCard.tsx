import React from 'react';
import { Card } from '@/components/ui';

export const PREFERENCE_CHIPS = [
  'I must commute at 08:30',
  'I have a toddler',
  'I prefer indoor exercise today',
  'We have an older adult at home',
] as const;

interface PlannerPreferencesCardProps {
  selectedPrefs: string[];
  onTogglePref: (chip: string) => void;
}

export function PlannerPreferencesCard({
  selectedPrefs,
  onTogglePref,
}: PlannerPreferencesCardProps): React.ReactElement {
  return (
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
              onClick={() => onTogglePref(chip)}
              className={`min-h-[44px] cursor-pointer rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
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
  );
}
