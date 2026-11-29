'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { CloudRain, Droplets, RefreshCw, Thermometer, Wind } from 'lucide-react';
import { CitySearch } from '@/components/dashboard/CitySearch';
import { DataConfidenceCard } from '@/components/dashboard/DataConfidenceCard';
import { HourlyChart } from '@/components/dashboard/HourlyChart';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { AlertBanner, Button, Card, Skeleton, SuitabilityBadge } from '@/components/ui';
import { getEuropeanAqiLabel, POLLUTANT_INFO } from '@/lib/aqi';

const AirQualityMap = dynamic(
  () => import('@/components/dashboard/AirQualityMap').then((m) => m.AirQualityMap),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[390px] w-full" />,
  },
);

export function DashboardView(): React.ReactElement {
  const {
    aqiData,
    loadingAqi,
    aqiError,
    aqiScale,
    setAqiScale,
    refreshAqi,
    setProfileModalOpen,
  } = useBreatheWise();

  const isStale =
    aqiData !== null && Date.now() - Date.parse(aqiData.fetchedAt) > 30 * 60 * 1000;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Urban Air Quality Dashboard</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Real-time modeled air quality, winter smog guidance, and household-tailored windows.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setProfileModalOpen(true)}>
            Customize Household
          </Button>
          <Button variant="ghost" size="sm" onClick={refreshAqi} disabled={loadingAqi}>
            <RefreshCw className={`h-4 w-4 ${loadingAqi ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      <CitySearch />

      {aqiData?.isDemo && (
        <AlertBanner
          tone="warning"
          title="Demo data (not live)"
          message="Live air-quality data could not be reached. Showing a representative winter-smog sample dataset."
          onRetry={refreshAqi}
        />
      )}

      {isStale && !aqiData?.isDemo && (
        <AlertBanner
          tone="info"
          title="Data may be stale"
          message="Readings were fetched over 30 minutes ago. Refresh for the latest modeled update."
          onRetry={refreshAqi}
        />
      )}

      {aqiError && !aqiData && (
        <AlertBanner tone="error" title="Unable to load air quality" message={aqiError} onRetry={refreshAqi} />
      )}

      {loadingAqi && !aqiData && (
        <div className="space-y-4">
          <Skeleton className="h-44 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      )}

      {aqiData && (
        <>
          {/* Hero AQI Card */}
          <Card aria-labelledby="hero-aqi-heading">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="hero-aqi-heading" className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Current Air Quality — {aqiData.location.name}
                  </h2>
                  <SuitabilityBadge level={aqiData.rules.nowSuitability} />
                </div>

                <div className="flex items-baseline gap-3">
                  <span className="font-mono-num text-5xl font-bold tracking-tight">
                    {aqiScale === 'us' ? aqiData.current.usAqi : aqiData.current.europeanAqi}
                  </span>
                  <div>
                    <p className="text-base font-semibold">
                      {aqiScale === 'us'
                        ? aqiData.current.categoryLabel
                        : getEuropeanAqiLabel(aqiData.current.europeanAqi)}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {aqiScale === 'us' ? 'US AQI scale' : 'European AQI scale'} • Dominant:{' '}
                      {aqiData.rules.dominantPollutant}
                    </p>
                  </div>
                </div>

                <p className="max-w-2xl text-sm">{aqiData.rules.nowHeadline}</p>
                {aqiData.rules.cautionNote && (
                  <p
                    role="status"
                    className="rounded-lg border border-amber-600/40 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    {aqiData.rules.cautionNote}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                <div
                  role="group"
                  aria-label="AQI scale toggle"
                  className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-1"
                >
                  <button
                    type="button"
                    onClick={() => setAqiScale('us')}
                    aria-pressed={aqiScale === 'us'}
                    className={`min-h-[36px] cursor-pointer rounded-md px-3 text-xs font-medium ${
                      aqiScale === 'us'
                        ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    US AQI
                  </button>
                  <button
                    type="button"
                    onClick={() => setAqiScale('eu')}
                    aria-pressed={aqiScale === 'eu'}
                    className={`min-h-[36px] cursor-pointer rounded-md px-3 text-xs font-medium ${
                      aqiScale === 'eu'
                        ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                        : 'text-[var(--text-muted)]'
                    }`}
                  >
                    European AQI
                  </button>
                </div>
              </div>
            </div>

            {/* Best / Worst / Ventilation quick summary */}
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-4 md:grid-cols-3">
              <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Best Outdoor Window</p>
                <p className="mt-1 font-mono-num text-sm font-semibold">
                  {aqiData.rules.bestOutdoorWindow
                    ? `${aqiData.rules.bestOutdoorWindow.startHour}–${aqiData.rules.bestOutdoorWindow.endHour} (avg ${aqiData.rules.bestOutdoorWindow.avgUsAqi})`
                    : 'Not available'}
                </p>
              </div>
              <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Worst Window</p>
                <p className="mt-1 font-mono-num text-sm font-semibold">
                  {aqiData.rules.worstOutdoorWindow
                    ? `${aqiData.rules.worstOutdoorWindow.startHour}–${aqiData.rules.worstOutdoorWindow.endHour} (avg ${aqiData.rules.worstOutdoorWindow.avgUsAqi})`
                    : 'Not available'}
                </p>
              </div>
              <div className="rounded-lg bg-[var(--surface-muted)] p-3">
                <p className="text-xs font-semibold text-[var(--text-muted)]">Window Ventilation</p>
                <p className="mt-1 text-sm font-semibold">{aqiData.rules.ventilation.headline}</p>
              </div>
            </div>
          </Card>

          {/* Data Confidence (OpenAQ station comparison) */}
          <DataConfidenceCard />

          {/* Interactive Location Map */}
          <AirQualityMap />

          {/* Weather & Winter Smog Context */}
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
                    {aqiData.current.temperatureC !== null
                      ? `${Math.round(aqiData.current.temperatureC)}°C`
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
                <Wind className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Wind Speed</p>
                  <p className="font-mono-num text-sm font-semibold">
                    {aqiData.current.windKmh !== null
                      ? `${Math.round(aqiData.current.windKmh)} km/h`
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
                <Droplets className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Humidity</p>
                  <p className="font-mono-num text-sm font-semibold">
                    {aqiData.current.humidityPct !== null
                      ? `${Math.round(aqiData.current.humidityPct)}%`
                      : '—'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5 rounded-lg border border-[var(--border)] p-3">
                <CloudRain className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Precipitation</p>
                  <p className="font-mono-num text-sm font-semibold">
                    {aqiData.current.precipitationMm !== null
                      ? `${aqiData.current.precipitationMm} mm`
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
            {aqiData.rules.inversionNote && (
              <p className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3 text-xs text-[var(--text-muted)]">
                {aqiData.rules.inversionNote}
              </p>
            )}
          </Card>

          {/* Hourly Forecast Chart */}
          <Card aria-labelledby="hourly-chart-heading">
            <h2 id="hourly-chart-heading" className="mb-2 text-base font-semibold">
              24-Hour Air Quality Forecast
            </h2>
            <HourlyChart hourly={aqiData.hourly} scale={aqiScale} />
          </Card>

          {/* Pollutant Breakdown */}
          <Card aria-labelledby="pollutants-heading">
            <h2 id="pollutants-heading" className="text-base font-semibold">
              Pollutant Breakdown
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(POLLUTANT_INFO) as Array<keyof typeof POLLUTANT_INFO>).map((key) => {
                const meta = POLLUTANT_INFO[key];
                const val = aqiData.current.pollutants[key];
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

          {/* Data Source Footer */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-4 text-xs text-[var(--text-muted)]">
            <p className="font-semibold text-[var(--text)]">
              Data Source:{' '}
              {aqiData.isDemo
                ? 'Demo winter-smog sample dataset (not live)'
                : 'Open-Meteo Air Quality (CAMS atmospheric model, not ground-station sensors) & Open-Meteo Weather'}
            </p>
            <p className="mt-1">
              Data as of: <span className="font-mono-num">{aqiData.dataAsOf}</span> • Last fetched:{' '}
              <span className="font-mono-num">{new Date(aqiData.fetchedAt).toLocaleTimeString()}</span>
            </p>
          </div>
        </>
      )}
    </div>
  );
}
