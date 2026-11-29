'use client';

import React, { useState } from 'react';
import { Table } from 'lucide-react';
import { Button, SuitabilityBadge } from '@/components/ui';
import type { HourlyPoint } from '@/types';

export function HourlyChart({
  hourly,
  scale,
}: {
  hourly: readonly HourlyPoint[];
  scale: 'us' | 'eu';
}): React.ReactElement {
  const [showTable, setShowTable] = useState(false);
  const slice = hourly.slice(0, 24);
  const values = slice.map((h) => (scale === 'us' ? (h.usAqi ?? 0) : (h.europeanAqi ?? 0)));
  const maxVal = Math.max(100, ...values);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[var(--text-muted)]">
          Next 24 hours ({scale === 'us' ? 'US AQI' : 'European AQI'}) — bars encode suitability by
          height, color, and pattern.
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowTable((prev) => !prev)}
          aria-expanded={showTable}
        >
          <Table className="h-4 w-4" aria-hidden="true" />
          <span>{showTable ? 'Hide data table' : 'View accessible table'}</span>
        </Button>
      </div>

      <div className="overflow-x-auto">
        <svg
          role="img"
          aria-label={`24-hour ${scale === 'us' ? 'US AQI' : 'European AQI'} forecast bar chart`}
          viewBox="0 0 720 190"
          className="h-48 w-full min-w-[520px]"
        >
          <defs>
            <pattern
              id="pat-caution"
              width="6"
              height="6"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="6" height="6" fill="#d97706" fillOpacity="0.25" />
              <line x1="0" y1="0" x2="0" y2="6" stroke="#b45309" strokeWidth="2" />
            </pattern>
            <pattern id="pat-avoid" width="6" height="6" patternUnits="userSpaceOnUse">
              <rect width="6" height="6" fill="#e11d48" fillOpacity="0.25" />
              <circle cx="3" cy="3" r="1.4" fill="#be123c" />
            </pattern>
          </defs>

          {slice.map((point, i) => {
            const val = scale === 'us' ? (point.usAqi ?? 0) : (point.europeanAqi ?? 0);
            const barH = Math.max(8, Math.round((val / maxVal) * 130));
            const x = 12 + i * 29;
            const y = 150 - barH;
            const fill =
              point.suitability === 'good'
                ? '#059669'
                : point.suitability === 'caution'
                  ? 'url(#pat-caution)'
                  : 'url(#pat-avoid)';
            const stroke =
              point.suitability === 'good'
                ? '#047857'
                : point.suitability === 'caution'
                  ? '#b45309'
                  : '#be123c';

            return (
              <g key={point.time}>
                <title>
                  {point.hourLabel}: {val} ({point.suitability})
                </title>
                <rect
                  x={x}
                  y={y}
                  width={21}
                  height={barH}
                  rx={4}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.25}
                />
                {i % 3 === 0 && (
                  <text
                    x={x + 10}
                    y={172}
                    textAnchor="middle"
                    fontSize="10"
                    fill="currentColor"
                    opacity={0.75}
                  >
                    {point.hourLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {showTable && (
        <div className="max-h-64 overflow-y-auto rounded-lg border border-[var(--border)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--surface-muted)]">
              <tr>
                <th className="px-3 py-2 font-semibold">Hour</th>
                <th className="px-3 py-2 font-semibold">{scale === 'us' ? 'US AQI' : 'EU AQI'}</th>
                <th className="px-3 py-2 font-semibold">Suitability</th>
                <th className="px-3 py-2 font-semibold">Wind</th>
                <th className="px-3 py-2 font-semibold">Temp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {slice.map((point) => (
                <tr key={point.time}>
                  <td className="px-3 py-2 font-mono-num">{point.hourLabel}</td>
                  <td className="px-3 py-2 font-mono-num">
                    {scale === 'us' ? (point.usAqi ?? '—') : (point.europeanAqi ?? '—')}
                  </td>
                  <td className="px-3 py-2">
                    <SuitabilityBadge level={point.suitability} compact />
                  </td>
                  <td className="px-3 py-2 font-mono-num">
                    {point.windKmh !== null ? `${Math.round(point.windKmh)} km/h` : '—'}
                  </td>
                  <td className="px-3 py-2 font-mono-num">
                    {point.temperatureC !== null ? `${Math.round(point.temperatureC)}°C` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
