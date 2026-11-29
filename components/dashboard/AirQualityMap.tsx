'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DivIcon, LeafletMap, Marker, TileLayer } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Minus, Plus } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { Button, Card, SuitabilityBadge } from '@/components/ui';
import { getSuitabilityStyle } from '@/lib/aqi';
import { LocationPointSchema } from '@/lib/validation';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function AirQualityMap(): React.ReactElement {
  const { location, aqiData, aqiScale, selectLocation } = useBreatheWise();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);

  const [latInput, setLatInput] = useState(String(round2(location.latitude)));
  const [lonInput, setLonInput] = useState(String(round2(location.longitude)));
  const [coordError, setCoordError] = useState<string | null>(null);

  useEffect(() => {
    setLatInput(String(round2(location.latitude)));
    setLonInput(String(round2(location.longitude)));
  }, [location.latitude, location.longitude]);

  const currentAqiVal =
    aqiData === null
      ? null
      : aqiScale === 'us'
        ? aqiData.current.usAqi
        : aqiData.current.europeanAqi;

  const suitability = aqiData?.rules.nowSuitability ?? 'caution';
  const style = getSuitabilityStyle(suitability);

  // Memoize DivIcon HTML from validated numeric & enum values only (no user text)
  const markerIcon = useMemo(() => {
    const safeNumber =
      typeof currentAqiVal === 'number' && Number.isFinite(currentAqiVal)
        ? String(Math.round(currentAqiVal))
        : '—';
    const html = [
      `<div style="display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:9999px;`,
      `background:${style.bgHex};color:${style.textHex};border:2px solid ${style.borderHex};`,
      `font-weight:700;font-size:12px;line-height:1;box-shadow:0 2px 6px rgba(15,23,42,0.2);white-space:nowrap;">`,
      `<span aria-hidden="true">${style.symbol}</span>`,
      `<span>${safeNumber}</span>`,
      `<span style="font-weight:600;font-size:11px;">${style.label}</span>`,
      `</div>`,
    ].join('');

    return new DivIcon({
      html,
      className: 'bw-aqi-marker',
      iconSize: [110, 28],
      iconAnchor: [55, 14],
    });
  }, [currentAqiVal, style.bgHex, style.borderHex, style.label, style.symbol, style.textHex]);

  // Initialize Leaflet map once; clean up on unmount (React strict mode safe)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = new LeafletMap(el, {
      center: [location.latitude, location.longitude],
      zoom: 11,
      minZoom: 2,
      maxZoom: 18,
      keyboard: true,
      zoomControl: false,
      attributionControl: true,
    });

    new TileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      minZoom: 2,
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    map.on('click', (e: { latlng: { lat: number; lng: number } }) => {
      const lat = round2(e.latlng.lat);
      const lon = round2(e.latlng.lng);
      const parsed = LocationPointSchema.safeParse({
        name: `Selected point (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
        latitude: lat,
        longitude: lon,
      });
      if (parsed.success) {
        setCoordError(null);
        selectLocation(parsed.data);
      }
    });

    mapRef.current = map;

    return () => {
      markerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Run once on mount/unmount; location & icon updates are handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update map center and marker without recreating map
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    map.setView([location.latitude, location.longitude], map.getZoom(), {
      animate: !prefersReducedMotion,
    });

    if (markerRef.current) {
      markerRef.current.setLatLng([location.latitude, location.longitude]);
      markerRef.current.setIcon(markerIcon);
    } else {
      const marker = new Marker([location.latitude, location.longitude], {
        icon: markerIcon,
        alt: `${location.name}: ${currentAqiVal ?? 'unknown'} (${style.label})`,
      }).addTo(map);
      markerRef.current = marker;
    }
  }, [
    location.latitude,
    location.longitude,
    location.name,
    markerIcon,
    currentAqiVal,
    style.label,
  ]);

  const handleManualCheck = (e: React.FormEvent) => {
    e.preventDefault();
    const latNum = round2(Number(latInput));
    const lonNum = round2(Number(lonInput));
    if (!Number.isFinite(latNum) || !Number.isFinite(lonNum)) {
      setCoordError('Enter valid numeric latitude (-90 to 90) and longitude (-180 to 180).');
      return;
    }
    const parsed = LocationPointSchema.safeParse({
      name: `Selected point (${latNum.toFixed(2)}, ${lonNum.toFixed(2)})`,
      latitude: latNum,
      longitude: lonNum,
    });
    if (!parsed.success) {
      setCoordError('Latitude must be between -90 and 90, and longitude between -180 and 180.');
      return;
    }
    setCoordError(null);
    selectLocation(parsed.data);
  };

  return (
    <Card aria-labelledby="where-you-are-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="where-you-are-heading" className="text-base font-semibold">
          Where you are
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          Click anywhere on the map or enter coordinates to inspect a spot.
        </p>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Map Region */}
        <div className="relative lg:col-span-2">
          <div
            ref={containerRef}
            role="region"
            aria-label={`Interactive air quality map centered on ${location.name}`}
            tabIndex={0}
            className="h-[300px] w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]"
          />

          {/* Accessible Zoom Controls (>= 44x44px touch targets) */}
          <div className="absolute right-3 top-3 z-[400] flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Zoom in map"
              onClick={() => mapRef.current?.zoomIn()}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm hover:bg-[var(--surface-muted)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Zoom out map"
              onClick={() => mapRef.current?.zoomOut()}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-sm hover:bg-[var(--surface-muted)]"
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="mt-1.5 text-xs text-[var(--text-muted)]">
            Map tiles &copy; OpenStreetMap contributors (loaded directly by your browser).
          </p>
        </div>

        {/* Accessible Live Summary + Keyboard Coordinate Picker */}
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-3.5">
          <div aria-live="polite" className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
              <span>Selected Location Summary</span>
            </div>
            <p className="text-sm font-semibold">{location.name}</p>
            <p className="font-mono-num text-xs text-[var(--text-muted)]">
              Coordinates: {round2(location.latitude).toFixed(2)},{' '}
              {round2(location.longitude).toFixed(2)}
            </p>
            {aqiData ? (
              <div className="space-y-1.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-num text-lg font-bold">
                    {aqiScale === 'us' ? aqiData.current.usAqi : aqiData.current.europeanAqi}{' '}
                    {aqiScale === 'us' ? 'US AQI' : 'EU AQI'}
                  </span>
                  <SuitabilityBadge level={aqiData.rules.nowSuitability} compact />
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Category: {aqiData.current.categoryLabel} • Dominant:{' '}
                  {aqiData.rules.dominantPollutant}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  Source: {aqiData.isDemo ? 'Demo dataset (not live)' : 'Open-Meteo CAMS'} • As of{' '}
                  <span className="font-mono-num">{aqiData.dataAsOf}</span>
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">Loading location summary...</p>
            )}
          </div>

          <form
            onSubmit={handleManualCheck}
            noValidate
            className="space-y-2 border-t border-[var(--border)] pt-3"
          >
            <p className="text-xs font-semibold">Keyboard Coordinate Check</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="map-lat-input"
                  className="block text-[11px] text-[var(--text-muted)]"
                >
                  Latitude
                </label>
                <input
                  id="map-lat-input"
                  type="number"
                  step="0.01"
                  min={-90}
                  max={90}
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  className="mt-0.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-mono-num"
                />
              </div>
              <div>
                <label
                  htmlFor="map-lon-input"
                  className="block text-[11px] text-[var(--text-muted)]"
                >
                  Longitude
                </label>
                <input
                  id="map-lon-input"
                  type="number"
                  step="0.01"
                  min={-180}
                  max={180}
                  value={lonInput}
                  onChange={(e) => setLonInput(e.target.value)}
                  className="mt-0.5 min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-mono-num"
                />
              </div>
            </div>
            {coordError && (
              <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">
                {coordError}
              </p>
            )}
            <Button type="submit" size="sm" variant="secondary" className="w-full">
              Check this spot
            </Button>
          </form>
        </div>
      </div>
    </Card>
  );
}
