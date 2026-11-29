import type { Metadata } from 'next';
import React from 'react';
import { Logo } from '@/components/brand/Logo';
import { Card } from '@/components/ui';
import { REI_DISCLAIMER } from '@/lib/rei';

export const metadata: Metadata = {
  title: 'About, Data Sources & Methodology',
};

export default function AboutPage(): React.ReactElement {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Logo variant="mark" size={40} decorative />
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            About, Data Sources &amp; Methodology
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            How BreatheWise combines deterministic rules with grounded AI—and what its limits are.
          </p>
        </div>
      </div>

      <Card>
        <h2 className="text-base font-semibold">1. Rules Decide, AI Explains</h2>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          BreatheWise uses a deterministic Rules Engine to classify every forecast hour into{' '}
          <strong>Good</strong>, <strong>Caution</strong>, or <strong>Avoid</strong> based on US AQI
          thresholds and your household&apos;s sensitivity profile. When Gemini is configured, it
          receives only verified JSON context to personalize explanations—it never invents readings,
          forecasts, or unverified emission savings. If AI is unavailable, every feature falls back
          cleanly to rule-based guidance.
        </p>
        <p className="mt-2 text-xs text-[var(--text-muted)] border-t border-[var(--border)] pt-2">
          <strong>Household &amp; Community Sharing:</strong> Action plans and toolkit guides can be
          shared with family members, neighborhood carpools, or school groups to coordinate outdoor
          recess timings and collective idle-reduction during winter smog episodes.
        </p>
      </Card>

      <Card>
        <h2 className="text-base font-semibold">2. Data Sources &amp; Limitations</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-muted)]">
          <li>
            <strong>Air Quality:</strong> Open-Meteo Air Quality API, powered by Copernicus
            Atmosphere Monitoring Service (CAMS) atmospheric models. Modelled grid data can differ
            from street-level monitoring stations, especially near busy roads or local smoke
            sources.
          </li>
          <li>
            <strong>Weather:</strong> Open-Meteo Forecast API (temperature, humidity, wind speed,
            precipitation) used to provide winter-inversion and dispersion context.
          </li>
          <li>
            <strong>Geocoding:</strong> Open-Meteo Geocoding API for city autocomplete.
          </li>
          <li>
            <strong>Data Confidence (Optional):</strong> OpenAQ v3 API (<code>openaq.org</code>)
            compares the nearest ground PM2.5 station (within 25 km and 3 hours, µg/m³) against the
            forecast model as a heuristic check.
          </li>
        </ul>
      </Card>

      <Card>
        <h2 className="text-base font-semibold">3. Relative Exposure Index (REI)</h2>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">{REI_DISCLAIMER}</p>
        <p className="mt-2 text-xs text-[var(--text-muted)]">
          Category weights: Good = 1, Moderate = 2, Unhealthy for Sensitive Groups = 3, Unhealthy =
          4, Very Unhealthy = 5, Hazardous = 6.
        </p>
      </Card>

      <Card>
        <h2 className="text-base font-semibold">4. Privacy &amp; Data Handling</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-muted)]">
          <li>No user accounts, no database, and no third-party analytics or tracking.</li>
          <li>
            Your household profile, recent cities, and habit tracker are stored solely in your
            browser&apos;s <code>localStorage</code> and can be exported or cleared anytime.
          </li>
          <li>
            Optional browser geolocation runs only on explicit click, and coordinates are rounded to
            2 decimal places (~1.1 km) before leaving your browser or querying Open-Meteo / OpenAQ.
          </li>
          <li>
            The interactive dashboard map loads raster tiles directly from OpenStreetMap (
            <code>tile.openstreetmap.org</code>); as with any external image request, your
            browser&apos;s IP address is visible to the OpenStreetMap tile server.
          </li>
          <li>Server route handlers do not log request bodies or store chat transcripts.</li>
        </ul>
      </Card>

      <Card className="border-amber-600/30 bg-amber-50/70 dark:bg-amber-950/30">
        <h2 className="text-base font-semibold">5. Health &amp; Medical Disclaimer</h2>
        <p className="mt-1.5 text-sm text-[var(--text-muted)]">
          BreatheWise is an informational planning tool and does not provide medical advice,
          diagnosis, or treatment. Always follow guidance from qualified healthcare professionals
          and local public-health authorities, and seek prompt medical care for breathing
          difficulties, chest pain, or worsening asthma/heart symptoms.
        </p>
      </Card>
    </div>
  );
}
