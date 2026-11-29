'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, Radio, RefreshCw } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { AlertBanner, Button, Card, Skeleton } from '@/components/ui';
import {
  AGREE_ABS_DIFF_UGM3,
  AGREE_REL_DIFF_PCT,
  MAX_STATION_AGE_HOURS,
  MAX_STATION_DISTANCE_KM,
} from '@/lib/source-comparison';

export function DataConfidenceCard(): React.ReactElement | null {
  const {
    stationConfigured,
    loadingStation,
    stationError,
    stationComparison,
    refreshStation,
  } = useBreatheWise();
  const [showInfo, setShowInfo] = useState(false);

  // Gracefully hide when OPENAQ_API_KEY is not configured (no error banner)
  if (!stationConfigured && !loadingStation) {
    return null;
  }

  if (loadingStation && !stationComparison) {
    return <Skeleton className="h-28 w-full" />;
  }

  if (stationError) {
    return (
      <AlertBanner
        tone="info"
        title="Data confidence: Model-only"
        message={stationError}
        onRetry={refreshStation}
      />
    );
  }

  if (!stationComparison) return null;

  const { status, stationName, distanceKm, measuredAt, reason, modelPm2_5, stationPm2_5 } =
    stationComparison;

  const badge =
    status === 'agree' ? (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-700/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/60 dark:text-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Sources agree</span>
      </span>
    ) : status === 'differ' ? (
      <span className="pattern-caution inline-flex items-center gap-1.5 rounded-full border border-amber-700/40 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-950 dark:border-amber-400/40 dark:bg-amber-950/60 dark:text-amber-200">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Sources differ</span>
      </span>
    ) : (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]">
        <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Model-only</span>
      </span>
    );

  return (
    <Card aria-labelledby="data-confidence-heading">
      <div aria-live="polite" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="data-confidence-heading" className="text-sm font-semibold">
              Data confidence
            </h2>
            {badge}
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowInfo((prev) => !prev)}
              aria-expanded={showInfo}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>How is this calculated?</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Refresh nearby station reading"
              onClick={refreshStation}
              disabled={loadingStation}
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingStation ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </Button>
          </div>
        </div>

        <p className="text-sm text-[var(--text)]">{reason}</p>

        {stationName && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
            <span>
              Station: <strong className="text-[var(--text)]">{stationName}</strong>
            </span>
            {distanceKm !== null && <span>Distance: {distanceKm} km</span>}
            {stationPm2_5 !== null && (
              <span className="font-mono-num">
                Station PM2.5: {stationPm2_5} µg/m³
                {modelPm2_5 !== null ? ` (Model: ${modelPm2_5} µg/m³)` : ''}
              </span>
            )}
            {measuredAt && (
              <span>
                Measured at: <span className="font-mono-num">{measuredAt}</span>
              </span>
            )}
          </div>
        )}

        {showInfo && (
          <p className="rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
            Heuristic comparison (not a scientific standard): compares Open-Meteo CAMS modelled
            PM2.5 with the nearest OpenAQ ground station (within {MAX_STATION_DISTANCE_KM} km and{' '}
            {MAX_STATION_AGE_HOURS} hours, µg/m³ only). Sources flag &ldquo;Sources differ&rdquo;
            when the difference exceeds both {AGREE_ABS_DIFF_UGM3} µg/m³ and {AGREE_REL_DIFF_PCT}
            %. When a nearby station reads higher, BreatheWise uses the higher reading for
            current-hour caution. Data via OpenAQ (openaq.org).
          </p>
        )}
      </div>
    </Card>
  );
}
