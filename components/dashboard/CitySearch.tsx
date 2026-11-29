'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { LocateFixed, MapPin, Search } from 'lucide-react';
import { useBreatheWise } from '@/components/providers/BreatheWiseContext';
import { Button } from '@/components/ui';
import type { LocationPoint } from '@/types';

export function CitySearch(): React.ReactElement {
  const { selectLocation, recentCities } = useBreatheWise();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LocationPoint[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(trimmed)}`);
        if (!res.ok) throw new Error('Search failed');
        const data = (await res.json()) as { results?: LocationPoint[] };
        setResults(data.results ?? []);
        setOpen(true);
        setActiveIndex(-1);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSelect = (loc: LocationPoint) => {
    selectLocation(loc);
    setQuery('');
    setOpen(false);
    setActiveIndex(-1);
    setGeoStatus(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open || results.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is unavailable. Please search for your city.');
      return;
    }
    setGeoStatus('Requesting approximate location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 100) / 100;
        const lon = Math.round(pos.coords.longitude * 100) / 100;
        selectLocation({
          name: `My Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`,
          latitude: lat,
          longitude: lon,
        });
        setGeoStatus('Using approximate coordinates (rounded to 2 decimal places).');
      },
      () => {
        setGeoStatus('Location permission declined. Use city search above anytime.');
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <label htmlFor="city-search-input" className="sr-only">
            Search city for air quality
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            id="city-search-input"
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-activedescendant={activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined}
            placeholder="Search city (e.g., Lahore, Delhi, Beijing, London)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-9 pr-3 text-sm"
          />

          {open && (
            <ul
              id={listboxId}
              role="listbox"
              aria-label="City suggestions"
              className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-lg"
            >
              {loading && (
                <li className="px-3 py-2 text-xs text-[var(--text-muted)]">Searching...</li>
              )}
              {!loading && results.length === 0 && (
                <li className="px-3 py-2 text-xs text-[var(--text-muted)]">
                  No matching cities found.
                </li>
              )}
              {results.map((item, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <li
                    key={`${item.name}-${item.latitude}-${item.longitude}`}
                    id={`${listboxId}-opt-${idx}`}
                    role="option"
                    aria-selected={isActive}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(item);
                    }}
                    className={`flex min-h-[44px] cursor-pointer items-center justify-between px-3 py-2 text-sm ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {item.name}
                        {item.admin1 ? `, ${item.admin1}` : ''}
                        {item.country ? `, ${item.country}` : ''}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Button variant="secondary" onClick={handleUseMyLocation}>
          <LocateFixed className="h-4 w-4" aria-hidden="true" />
          <span>Use my location</span>
        </Button>
      </div>

      {geoStatus && (
        <p role="status" aria-live="polite" className="text-xs text-[var(--text-muted)]">
          {geoStatus}
        </p>
      )}

      {recentCities.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Recent cities">
          <span className="text-xs text-[var(--text-muted)]">Recent:</span>
          {recentCities.map((city) => (
            <button
              key={`${city.name}-${city.latitude}-${city.longitude}`}
              type="button"
              onClick={() => handleSelect(city)}
              className="min-h-[32px] cursor-pointer rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs hover:bg-[var(--surface-muted)]"
            >
              {city.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
