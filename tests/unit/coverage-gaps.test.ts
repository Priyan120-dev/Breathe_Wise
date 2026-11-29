import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getGeocode } from '@/app/api/geocode/route';
import { GET as getStation } from '@/app/api/station/route';
import { CommuteView } from '@/components/commute/CommuteView';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { ProfileModal } from '@/components/layout/ProfileModal';
import { DailyPlannerView } from '@/components/planner/DailyPlannerView';
import { BreatheWiseProvider } from '@/components/providers/BreatheWiseContext';
import { IndoorToolkitView } from '@/components/toolkit/IndoorToolkitView';
import { getEuropeanAqiLabel, getUsAqiCategory } from '@/lib/aqi';
import { buildDemoAqiPayload } from '@/lib/demo-data';
import { fetchLiveAqiAndWeather, roundCoord, searchCities } from '@/lib/openmeteo';
import { classifySuitability, DEFAULT_PROFILE } from '@/lib/rules-engine';
import { loadProfile } from '@/lib/storage';
import type { PlanResponse } from '@/types';

function setupMatchMedia(): void {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
}

function wrapProvider(...children: React.ReactElement[]): React.ReactElement {
  return React.createElement(BreatheWiseProvider, null, ...children);
}

function makePlanResponse(overrides: Partial<PlanResponse> = {}): PlanResponse {
  return {
    isFallback: true,
    fallbackReason: 'missing_key',
    badgeLabel: 'Rule-based guidance — Key not configured',
    summary: 'Peak smog in the morning; brief outdoor window at 13:00–14:00.',
    generatedAt: '2026-11-29T08:00:00Z',
    reiComparison: {
      usualRei: 4.5,
      suggestedRei: 1.5,
      difference: 3,
      percentChange: -67,
      usualMinutesOutdoors: 90,
      suggestedMinutesOutdoors: 30,
      disclaimer: 'Indicative comparison only.',
    },
    slots: [
      {
        timeRange: '08:00–10:00',
        activity: 'Morning commute',
        suitability: 'avoid',
        guidance: 'Use transit or wear an N95 mask.',
        indoorAlternative: 'Delay non-essential errands until afternoon.',
      },
      {
        timeRange: '13:00–15:00',
        activity: 'Afternoon errands',
        suitability: 'caution',
        guidance: 'Keep outdoor time brief.',
      },
      {
        timeRange: '19:00–21:00',
        activity: 'Evening wind-down',
        suitability: 'avoid',
        guidance: 'Keep windows closed and run HEPA purifier.',
      },
    ],
    ...overrides,
  };
}

describe('Coverage gaps: components, user flows, and upstream failure modes', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    setupMatchMedia();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('DailyPlannerView: cache, regenerate, preferences, and error state', () => {
    it('renders plan, caches in sessionStorage, toggles preferences, and regenerates', async () => {
      const user = userEvent.setup();
      const demo = buildDemoAqiPayload();
      let planCalls = 0;

      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/plan')) {
          planCalls += 1;
          return Promise.resolve(
            new Response(
              JSON.stringify(
                makePlanResponse({
                  summary: `Plan generation #${planCalls}`,
                }),
              ),
              { status: 200 },
            ),
          );
        }
        return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
      });

      const { unmount } = render(wrapProvider(React.createElement(DailyPlannerView)));

      await waitFor(() => {
        expect(screen.getByText('Plan generation #1')).toBeInTheDocument();
      });
      expect(planCalls).toBe(1);

      // Toggle REI explanation
      await user.click(screen.getByRole('button', { name: /How is this calculated/i }));
      expect(screen.getByText('Indicative comparison only.')).toBeInTheDocument();

      // Re-mount should hit sessionStorage cache without another /api/plan call
      unmount();
      render(wrapProvider(React.createElement(DailyPlannerView)));

      await waitFor(() => {
        expect(screen.getByText('Plan generation #1')).toBeInTheDocument();
      });
      expect(planCalls).toBe(1);

      // Click Regenerate plan -> bypasses cache and calls /api/plan again
      await user.click(screen.getByRole('button', { name: /Regenerate plan/i }));
      await waitFor(() => {
        expect(screen.getByText('Plan generation #2')).toBeInTheDocument();
      });
      expect(planCalls).toBe(2);

      // Toggle preference chip -> triggers a new plan fetch for the new cache key
      await user.click(screen.getByRole('button', { name: /I have a toddler/i }));
      await waitFor(() => {
        expect(screen.getByText('Plan generation #3')).toBeInTheDocument();
      });
      expect(planCalls).toBe(3);
    });

    it('displays error banner on /api/plan failure and recovers on retry', async () => {
      const user = userEvent.setup();
      const demo = buildDemoAqiPayload();
      let shouldFail = true;

      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/plan')) {
          if (shouldFail) {
            return Promise.resolve(
              new Response(JSON.stringify({ error: { message: 'Planner service overloaded' } }), {
                status: 503,
              }),
            );
          }
          return Promise.resolve(new Response(JSON.stringify(makePlanResponse()), { status: 200 }));
        }
        return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
      });

      render(wrapProvider(React.createElement(DailyPlannerView)));

      await waitFor(() => {
        expect(screen.getByText(/Planner service overloaded/i)).toBeInTheDocument();
      });

      shouldFail = false;
      await user.click(screen.getByRole('button', { name: /Retry/i }));

      await waitFor(() => {
        expect(screen.getByText(/Peak smog in the morning/i)).toBeInTheDocument();
      });
    });
  });

  describe('IndoorToolkitView: budget and concern filters', () => {
    it('filters toolkit cards by budget and concern', async () => {
      const user = userEvent.setup();
      const demo = buildDemoAqiPayload();
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify(demo), { status: 200 }),
      );

      render(wrapProvider(React.createElement(IndoorToolkitView)));

      await waitFor(() => {
        expect(screen.getByText('Indoor Air Toolkit')).toBeInTheDocument();
      });

      const budgetSelect = screen.getByLabelText(/Filter by budget/i);
      const concernSelect = screen.getByLabelText(/Filter by concern/i);

      await user.selectOptions(budgetSelect, 'medium');
      expect(screen.queryByText(/Free cost/i)).not.toBeInTheDocument();
      expect(screen.getAllByText(/Medium cost/i).length).toBeGreaterThan(0);

      await user.selectOptions(budgetSelect, 'all');
      await user.selectOptions(concernSelect, 'no2');
      expect(screen.getByText(/Cut Indoor Cooking Pollution/i)).toBeInTheDocument();
    });
  });

  describe('CommuteView: loading and ranked render', () => {
    it('shows loading skeletons while fetching and renders ranked commute options once loaded', async () => {
      const demo = buildDemoAqiPayload();
      let resolveAqi: (res: Response) => void = () => {};
      const pendingAqi = new Promise<Response>((resolve) => {
        resolveAqi = resolve;
      });

      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/aqi')) {
          return pendingAqi;
        }
        return Promise.resolve(
          new Response(JSON.stringify({ configured: false, station: null }), { status: 200 }),
        );
      });

      const { container } = render(wrapProvider(React.createElement(CommuteView)));

      expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);

      resolveAqi(new Response(JSON.stringify(demo), { status: 200 }));

      await waitFor(() => {
        expect(screen.getByText('#1')).toBeInTheDocument();
        expect(screen.getAllByText(/Exposure Trade-off/i).length).toBeGreaterThan(0);
      });
    });
  });

  describe('DashboardView: error state + ProfileModal flow', () => {
    it('renders error alert when /api/aqi fails and allows retry', async () => {
      const user = userEvent.setup();
      const demo = buildDemoAqiPayload();
      let failAqi = true;

      vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
        const url = typeof input === 'string' ? input : input.toString();
        if (url.includes('/api/aqi')) {
          if (failAqi) {
            return Promise.resolve(
              new Response(JSON.stringify({ error: { message: 'AQI service error' } }), {
                status: 500,
              }),
            );
          }
          return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
        }
        return Promise.resolve(
          new Response(JSON.stringify({ configured: false, station: null }), { status: 200 }),
        );
      });

      render(wrapProvider(React.createElement(DashboardView)));

      await waitFor(() => {
        expect(screen.getByText(/Unable to load air quality/i)).toBeInTheDocument();
      });

      failAqi = false;
      await user.click(screen.getByRole('button', { name: /Retry/i }));

      await waitFor(() => {
        expect(screen.getByText(/Demo data \(not live\)/i)).toBeInTheDocument();
      });
    });

    it('updates household profile through ProfileModal and persists to localStorage', async () => {
      const user = userEvent.setup();
      const demo = buildDemoAqiPayload();
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify(demo), { status: 200 }),
      );

      render(wrapProvider(React.createElement(DashboardView), React.createElement(ProfileModal)));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Customize Household/i })).toBeInTheDocument();
      });

      await user.click(screen.getByRole('button', { name: /Customize Household/i }));
      expect(screen.getByText(/Household Profile \(Step 1 of 3\)/i)).toBeInTheDocument();

      await user.click(screen.getByLabelText(/Children in household/i));
      await user.click(screen.getByRole('button', { name: /Next/i }));

      expect(screen.getByText(/Household Profile \(Step 2 of 3\)/i)).toBeInTheDocument();
      await user.selectOptions(screen.getByLabelText(/Usual commute mode/i), 'walk');
      await user.click(screen.getByRole('button', { name: /Next/i }));

      expect(screen.getByText(/Household Profile \(Step 3 of 3\)/i)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /Save profile/i }));

      const persisted = loadProfile();
      expect(persisted.sensitivities).toContain('child');
      expect(persisted.commuteMode).toBe('walk');
    });
  });

  describe('Upstream API failure modes (Open-Meteo 5xx/timeout, Geocode 502, Station error)', () => {
    it('fetchLiveAqiAndWeather throws after retries on 503 upstream HTTP error', async () => {
      vi.useFakeTimers();
      vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
        Promise.resolve(new Response('Service Unavailable', { status: 503 })),
      );

      const promise = fetchLiveAqiAndWeather({
        name: 'TestCity503',
        latitude: 12.34,
        longitude: 56.78,
      });
      const expectation = expect(promise).rejects.toThrow(/Upstream HTTP 503/);
      await vi.advanceTimersByTimeAsync(1000);
      await expectation;
    });

    it('searchCities rejects on AbortError timeout without hanging', async () => {
      vi.useFakeTimers();
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(
        Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }),
      );

      const promise = searchCities('TimeoutCityTest');
      const expectation = expect(promise).rejects.toThrow(/aborted/i);
      await vi.advanceTimersByTimeAsync(1000);
      await expectation;
    });

    it('GET /api/geocode returns 502 UPSTREAM_UNAVAILABLE when upstream fails', async () => {
      vi.useFakeTimers();
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Bad Gateway', { status: 502 }));

      const promise = getGeocode(new Request('http://localhost/api/geocode?q=FailingCity502'));
      await vi.advanceTimersByTimeAsync(1000);
      const res = await promise;
      expect(res.status).toBe(502);
    });

    it('GET /api/station returns 502 OPENAQ_UNAVAILABLE when OPENAQ_API_KEY is set and OpenAQ returns 500', async () => {
      vi.stubEnv('OPENAQ_API_KEY', 'test-openaq-key');
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('Server Error', { status: 500 }),
      );

      const res = await getStation(new Request('http://localhost/api/station?lat=11.11&lon=22.22'));
      expect(res.status).toBe(502);
      const body = (await res.json()) as { error: { code: string } };
      expect(body.error.code).toBe('OPENAQ_UNAVAILABLE');
    });
  });

  describe('AQI, rules engine, and storage boundary fallbacks', () => {
    it('handles null AQI inputs and all European AQI label ranges', () => {
      expect(getUsAqiCategory(null).key).toBe('good');
      expect(classifySuitability(null, DEFAULT_PROFILE)).toBe('good');
      expect(getEuropeanAqiLabel(null)).toBe('Unknown');
      expect(getEuropeanAqiLabel(20)).toBe('Good');
      expect(getEuropeanAqiLabel(40)).toBe('Fair');
      expect(getEuropeanAqiLabel(60)).toBe('Moderate');
      expect(getEuropeanAqiLabel(80)).toBe('Poor');
      expect(getEuropeanAqiLabel(100)).toBe('Very Poor');
      expect(getEuropeanAqiLabel(120)).toBe('Extremely Poor');
    });

    it('loadProfile falls back to DEFAULT_PROFILE when localStorage has schema-invalid object', () => {
      window.localStorage.setItem(
        'breathewise:v1:profile',
        JSON.stringify({ sensitivities: ['not_a_real_group'], commuteHour: 99 }),
      );
      expect(loadProfile()).toEqual(DEFAULT_PROFILE);
    });

    it('roundCoord rounds latitude and longitude to 2 decimal places', () => {
      expect(roundCoord(28.613939)).toBe(28.61);
      expect(roundCoord(77.209021)).toBe(77.21);
    });

    it('storage scales, theme preferences and onboarding flags load and save correctly', async () => {
      const {
        loadAqiScale,
        saveAqiScale,
        loadThemePreference,
        saveThemePreference,
        loadOnboarded,
        saveOnboarded,
        exportAllLocalData,
        clearAllLocalData,
      } = await import('@/lib/storage');

      saveAqiScale('eu');
      expect(loadAqiScale()).toBe('eu');
      saveAqiScale('us');
      expect(loadAqiScale()).toBe('us');

      saveThemePreference('dark');
      expect(loadThemePreference()).toBe('dark');
      saveThemePreference('light');
      expect(loadThemePreference()).toBe('light');

      saveOnboarded(true);
      expect(loadOnboarded()).toBe(true);

      const exported = exportAllLocalData();
      expect(exported).toContain('"profile":');
      expect(JSON.parse(exported)).toHaveProperty('version', 1);

      clearAllLocalData();
      expect(loadOnboarded()).toBe(false);
    });

    it('POST /api/plan rejects body exceeding maximum size and malformed json', async () => {
      const { POST: postPlan } = await import('@/app/api/plan/route');
      const oversizedPayload = 'a'.repeat(35 * 1024);
      const resOversized = await postPlan(
        new Request('http://localhost/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: oversizedPayload,
        }),
      );
      expect(resOversized.status).toBe(413);

      const resMalformed = await postPlan(
        new Request('http://localhost/api/plan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{ invalid_json ',
        }),
      );
      expect(resMalformed.status).toBe(400);
    });
  });
});
