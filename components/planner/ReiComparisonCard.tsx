import React, { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import type { ReiComparison } from '@/types';

interface ReiComparisonCardProps {
  reiComparison: ReiComparison;
}

export function ReiComparisonCard({ reiComparison }: ReiComparisonCardProps): React.ReactElement {
  const [showReiInfo, setShowReiInfo] = useState(false);

  return (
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
          <p className="mt-1 font-mono-num text-2xl font-bold">{reiComparison.usualRei}</p>
          <p className="text-xs text-[var(--text-muted)]">
            ~{reiComparison.usualMinutesOutdoors} min outdoors
          </p>
        </div>
        <div className="rounded-lg border border-[var(--accent)] bg-[var(--accent-soft)] p-3">
          <p className="text-xs font-semibold text-[var(--accent)]">Suggested day</p>
          <p className="mt-1 font-mono-num text-2xl font-bold text-[var(--accent)]">
            {reiComparison.suggestedRei}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            ~{reiComparison.suggestedMinutesOutdoors} min outdoors
          </p>
        </div>
        <div className="rounded-lg border border-[var(--border)] p-3">
          <p className="text-xs text-[var(--text-muted)]">Relative difference</p>
          <p className="mt-1 font-mono-num text-2xl font-bold">
            {reiComparison.percentChange <= 0
              ? `${reiComparison.percentChange}%`
              : `+${reiComparison.percentChange}%`}
          </p>
          <p className="text-xs text-[var(--text-muted)]">Indicative comparison only</p>
        </div>
      </div>

      {showReiInfo && (
        <p className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
          {reiComparison.disclaimer}
        </p>
      )}
    </Card>
  );
}
