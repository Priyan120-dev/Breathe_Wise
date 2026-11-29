import { DEFAULT_PROFILE } from '@/lib/rules-engine';
import { HouseholdProfileSchema, LocationPointSchema } from '@/lib/validation';
import type { HabitLog, HouseholdProfile, LocationPoint } from '@/types';

const STORAGE_VERSION = 1;

const KEYS = {
  version: 'breathewise:v1:version',
  profile: 'breathewise:v1:profile',
  location: 'breathewise:v1:location',
  recentCities: 'breathewise:v1:recent_cities',
  habits: 'breathewise:v1:habits',
  unitScale: 'breathewise:v1:aqi_scale',
  theme: 'breathewise:v1:theme',
  onboarded: 'breathewise:v1:onboarded',
} as const;

function safeGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
    window.localStorage.setItem(KEYS.version, String(STORAGE_VERSION));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function loadProfile(): HouseholdProfile {
  const raw = safeGet(KEYS.profile);
  if (!raw) return DEFAULT_PROFILE;
  try {
    const parsed = HouseholdProfileSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: HouseholdProfile): void {
  const parsed = HouseholdProfileSchema.safeParse(profile);
  if (parsed.success) {
    safeSet(KEYS.profile, JSON.stringify(parsed.data));
  }
}

export function loadSelectedLocation(): LocationPoint | null {
  const raw = safeGet(KEYS.location);
  if (!raw) return null;
  try {
    const parsed = LocationPointSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveSelectedLocation(location: LocationPoint): void {
  const parsed = LocationPointSchema.safeParse(location);
  if (parsed.success) {
    safeSet(KEYS.location, JSON.stringify(parsed.data));
  }
}

export function loadRecentCities(): LocationPoint[] {
  const raw = safeGet(KEYS.recentCities);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const valid: LocationPoint[] = [];
    for (const item of arr) {
      const parsed = LocationPointSchema.safeParse(item);
      if (parsed.success) valid.push(parsed.data);
    }
    return valid.slice(0, 5);
  } catch {
    return [];
  }
}

export function addRecentCity(location: LocationPoint): LocationPoint[] {
  const existing = loadRecentCities().filter(
    (c) =>
      Math.abs(c.latitude - location.latitude) > 0.02 ||
      Math.abs(c.longitude - location.longitude) > 0.02,
  );
  const next = [location, ...existing].slice(0, 5);
  safeSet(KEYS.recentCities, JSON.stringify(next));
  return next;
}

export function loadHabitLog(): HabitLog {
  const raw = safeGet(KEYS.habits);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean: HabitLog = {};
    for (const [dateKey, ids] of Object.entries(parsed)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey) && Array.isArray(ids)) {
        clean[dateKey] = ids.filter((x): x is string => typeof x === 'string').slice(0, 20);
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveHabitLog(log: HabitLog): void {
  safeSet(KEYS.habits, JSON.stringify(log));
}

export function loadAqiScale(): 'us' | 'eu' {
  const raw = safeGet(KEYS.unitScale);
  return raw === 'eu' ? 'eu' : 'us';
}

export function saveAqiScale(scale: 'us' | 'eu'): void {
  safeSet(KEYS.unitScale, scale);
}

export function loadThemePreference(): 'light' | 'dark' | 'system' {
  const raw = safeGet(KEYS.theme);
  if (raw === 'light' || raw === 'dark') return raw;
  return 'system';
}

export function saveThemePreference(theme: 'light' | 'dark' | 'system'): void {
  safeSet(KEYS.theme, theme);
}

export function loadOnboarded(): boolean {
  return safeGet(KEYS.onboarded) === 'true';
}

export function saveOnboarded(done: boolean): void {
  safeSet(KEYS.onboarded, done ? 'true' : 'false');
}

export function exportAllLocalData(): string {
  return JSON.stringify(
    {
      version: STORAGE_VERSION,
      exportedAt: new Date().toISOString(),
      profile: loadProfile(),
      selectedLocation: loadSelectedLocation(),
      recentCities: loadRecentCities(),
      habitLog: loadHabitLog(),
    },
    null,
    2,
  );
}

export function clearAllLocalData(): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.values(KEYS)) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}
