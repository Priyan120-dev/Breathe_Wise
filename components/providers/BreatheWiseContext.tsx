'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { DEFAULT_PROFILE, runRulesEngine } from '@/lib/rules-engine';
import { compareSources } from '@/lib/source-comparison';
import {
  addRecentCity,
  clearAllLocalData,
  loadAqiScale,
  loadOnboarded,
  loadProfile,
  loadRecentCities,
  loadSelectedLocation,
  loadThemePreference,
  saveAqiScale,
  saveOnboarded,
  saveProfile,
  saveSelectedLocation,
  saveThemePreference,
} from '@/lib/storage';
import type {
  AqiPayload,
  HouseholdProfile,
  LocationPoint,
  SourceComparison,
  StationReading,
} from '@/types';

const DEFAULT_CITY: LocationPoint = {
  name: 'Lahore',
  country: 'Pakistan',
  admin1: 'Punjab',
  latitude: 31.55,
  longitude: 74.34,
};

interface BreatheWiseContextValue {
  location: LocationPoint;
  recentCities: LocationPoint[];
  profile: HouseholdProfile;
  aqiData: AqiPayload | null;
  loadingAqi: boolean;
  aqiError: string | null;
  stationConfigured: boolean;
  stationData: StationReading | null;
  loadingStation: boolean;
  stationError: string | null;
  stationComparison: SourceComparison | null;
  aqiScale: 'us' | 'eu';
  theme: 'light' | 'dark' | 'system';
  profileModalOpen: boolean;
  setProfileModalOpen: (open: boolean) => void;
  selectLocation: (loc: LocationPoint) => void;
  updateProfile: (next: HouseholdProfile) => void;
  setAqiScale: (scale: 'us' | 'eu') => void;
  toggleTheme: () => void;
  refreshAqi: () => void;
  refreshStation: () => void;
  resetAllData: () => void;
}

const BreatheWiseContext = createContext<BreatheWiseContextValue | null>(null);

export function BreatheWiseProvider({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const [location, setLocation] = useState<LocationPoint>(DEFAULT_CITY);
  const [recentCities, setRecentCities] = useState<LocationPoint[]>([]);
  const [profile, setProfile] = useState<HouseholdProfile>(DEFAULT_PROFILE);
  const [rawAqiData, setRawAqiData] = useState<AqiPayload | null>(null);
  const [loadingAqi, setLoadingAqi] = useState<boolean>(true);
  const [aqiError, setAqiError] = useState<string | null>(null);
  const [stationConfigured, setStationConfigured] = useState<boolean>(false);
  const [stationData, setStationData] = useState<StationReading | null>(null);
  const [loadingStation, setLoadingStation] = useState<boolean>(false);
  const [stationError, setStationError] = useState<string | null>(null);
  const [aqiScale, setAqiScaleState] = useState<'us' | 'eu'>('us');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [hydrated, setHydrated] = useState<boolean>(false);

  useEffect(() => {
    const savedLoc = loadSelectedLocation();
    const savedProfile = loadProfile();
    const savedScale = loadAqiScale();
    const savedTheme = loadThemePreference();
    const savedRecent = loadRecentCities();
    const onboarded = loadOnboarded();

    if (savedLoc) setLocation(savedLoc);
    setProfile(savedProfile);
    setAqiScaleState(savedScale);
    setTheme(savedTheme);
    setRecentCities(savedRecent);
    if (!onboarded) {
      setProfileModalOpen(false);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const prefersDark =
      typeof window.matchMedia === 'function'
        ? (window.matchMedia('(prefers-color-scheme: dark)')?.matches ?? false)
        : false;
    const isDark = theme === 'dark' || (theme === 'system' && prefersDark);
    root.classList.toggle('dark', isDark);
  }, [theme]);

  const fetchAqi = useCallback(
    async (targetLoc: LocationPoint, targetProfile: HouseholdProfile) => {
      setLoadingAqi(true);
      setAqiError(null);
      try {
        const params = new URLSearchParams({
          lat: String(Math.round(targetLoc.latitude * 100) / 100),
          lon: String(Math.round(targetLoc.longitude * 100) / 100),
          name: targetLoc.name,
        });
        if (targetLoc.country) params.set('country', targetLoc.country);
        if (targetProfile.sensitivities.length > 0) {
          params.set('sensitivities', targetProfile.sensitivities.join(','));
        }

        const res = await fetch(`/api/aqi?${params.toString()}`);
        if (!res.ok) {
          throw new Error('Failed to load air-quality data');
        }
        const data = (await res.json()) as AqiPayload;
        setRawAqiData(data);
      } catch {
        setAqiError('Could not load air-quality readings. Please retry.');
      } finally {
        setLoadingAqi(false);
      }
    },
    [],
  );

  const fetchStation = useCallback(async (targetLoc: LocationPoint) => {
    setLoadingStation(true);
    setStationError(null);
    try {
      const params = new URLSearchParams({
        lat: String(Math.round(targetLoc.latitude * 100) / 100),
        lon: String(Math.round(targetLoc.longitude * 100) / 100),
      });
      const res = await fetch(`/api/station?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to load nearby station data');
      }
      const data = (await res.json()) as {
        configured: boolean;
        station: StationReading | null;
      };
      setStationConfigured(Boolean(data.configured));
      setStationData(data.station ?? null);
    } catch {
      setStationError('Nearby OpenAQ station check is temporarily unavailable.');
      setStationData(null);
    } finally {
      setLoadingStation(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void fetchAqi(location, profile);
    void fetchStation(location);
  }, [hydrated, location, profile, fetchAqi, fetchStation]);

  const stationComparison = useMemo(() => {
    if (!rawAqiData) return null;
    return compareSources(rawAqiData.current.pollutants.pm2_5, stationData);
  }, [rawAqiData, stationData]);

  const aqiData = useMemo(() => {
    if (!rawAqiData) return null;
    if (
      stationComparison &&
      stationComparison.status === 'differ' &&
      stationComparison.stationHigher
    ) {
      const cautiousRules = runRulesEngine(
        rawAqiData.current.usAqi,
        rawAqiData.current.pollutants,
        rawAqiData.hourly,
        rawAqiData.current.windKmh,
        rawAqiData.current.temperatureC,
        profile,
        stationComparison,
      );
      return { ...rawAqiData, rules: cautiousRules };
    }
    return rawAqiData;
  }, [rawAqiData, stationComparison, profile]);

  const selectLocation = useCallback((loc: LocationPoint) => {
    const rounded: LocationPoint = {
      ...loc,
      latitude: Math.round(loc.latitude * 100) / 100,
      longitude: Math.round(loc.longitude * 100) / 100,
    };
    setLocation(rounded);
    saveSelectedLocation(rounded);
    setRecentCities(addRecentCity(rounded));
  }, []);

  const updateProfile = useCallback((next: HouseholdProfile) => {
    setProfile(next);
    saveProfile(next);
    saveOnboarded(true);
  }, []);

  const setAqiScale = useCallback((scale: 'us' | 'eu') => {
    setAqiScaleState(scale);
    saveAqiScale(scale);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      saveThemePreference(next);
      return next;
    });
  }, []);

  const refreshAqi = useCallback(() => {
    void fetchAqi(location, profile);
    void fetchStation(location);
  }, [fetchAqi, fetchStation, location, profile]);

  const refreshStation = useCallback(() => {
    void fetchStation(location);
  }, [fetchStation, location]);

  const resetAllData = useCallback(() => {
    clearAllLocalData();
    setProfile(DEFAULT_PROFILE);
    setLocation(DEFAULT_CITY);
    setRecentCities([]);
    setAqiScaleState('us');
    setTheme('system');
  }, []);

  const contextValue = useMemo<BreatheWiseContextValue>(
    () => ({
      location,
      recentCities,
      profile,
      aqiData,
      loadingAqi,
      aqiError,
      stationConfigured,
      stationData,
      loadingStation,
      stationError,
      stationComparison,
      aqiScale,
      theme,
      profileModalOpen,
      setProfileModalOpen,
      selectLocation,
      updateProfile,
      setAqiScale,
      toggleTheme,
      refreshAqi,
      refreshStation,
      resetAllData,
    }),
    [
      location,
      recentCities,
      profile,
      aqiData,
      loadingAqi,
      aqiError,
      stationConfigured,
      stationData,
      loadingStation,
      stationError,
      stationComparison,
      aqiScale,
      theme,
      profileModalOpen,
      selectLocation,
      updateProfile,
      setAqiScale,
      toggleTheme,
      refreshAqi,
      refreshStation,
      resetAllData,
    ],
  );

  return <BreatheWiseContext.Provider value={contextValue}>{children}</BreatheWiseContext.Provider>;
}

export function useBreatheWise(): BreatheWiseContextValue {
  const ctx = useContext(BreatheWiseContext);
  if (!ctx) {
    throw new Error('useBreatheWise must be used within BreatheWiseProvider');
  }
  return ctx;
}
