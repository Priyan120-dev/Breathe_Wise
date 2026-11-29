import React from 'react';
import { Card } from '@/components/ui';
import { POLLUTANT_INFO } from '@/lib/aqi';
import type { AqiPayload } from '@/types';

export function PollutantBreakdownCard({
  pollutants,
}: {
  pollutants: AqiPayload['current']['pollutants'];
}): React.ReactElement {
  return (
    <Card aria-labelledby="pollutants-heading">
      <h2 id="pollutants-heading" className="text-base font-semibold">
        Pollutant Breakdown
      </h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(POLLUTANT_INFO) as Array<keyof typeof POLLUTANT_INFO>).map((key) => {
          const meta = POLLUTANT_INFO[key];
          const val = pollutants[key];
          return (
            <div key={key} className="rounded-lg border border-[var(--border)] p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-semibold">{meta.name}</span>
                <span className="font-mono-num text-sm font-bold">
                  {val !== null ? `${Math.round(val * 10) / 10} ${meta.unit}` : '—'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--text-muted)]">{meta.plainMeaning}</p>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
