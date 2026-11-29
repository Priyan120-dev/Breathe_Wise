import React from 'react';
import { CloudRain, Droplets, Thermometer, Wind } from 'lucide-react';
import { Card } from '@/components/ui';
import type { AqiPayload } from '@/types';

export function WeatherContextCard({
  current,
  inversionNote,
}: {
  current: AqiPayload['current'];
  inversionNote: string | null;
}): React.ReactElement {
  return (
    <Card aria-labelledby="weather-heading">
      <h2 id="weather-heading" className="text-base font-semibold">
        Weather &amp; Dispersion Context
      </h2>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
          <Thermometer className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <p className="text-xs text-[var(--text-muted)]">Temperature</p>
            <p className="font-mono-num text-sm font-semibold">
              {current.temperatureC !== null ? `${Math.round(current.temperatureC)}°C` : '—'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
          <Wind className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <p className="text-xs text-[var(--text-muted)]">Wind Speed</p>
            <p className="font-mono-num text-sm font-semibold">
              {current.windKmh !== null ? `${Math.round(current.windKmh)} km/h` : '—'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
          <Droplets className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <p className="text-xs text-[var(--text-muted)]">Humidity</p>
            <p className="font-mono-num text-sm font-semibold">
              {current.humidityPct !== null ? `${Math.round(current.humidityPct)}%` : '—'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
          <CloudRain className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
          <div>
            <p className="text-xs text-[var(--text-muted)]">Precipitation</p>
            <p className="font-mono-num text-sm font-semibold">
              {current.precipitationMm !== null ? `${current.precipitationMm} mm` : '—'}
            </p>
          </div>
        </div>
      </div>
      {inversionNote && (
        <p className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
          {inversionNote}
        </p>
      )}
    </Card>
  );
}
