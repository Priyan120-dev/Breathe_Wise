import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getAqi } from '@/app/api/aqi/route';
import { POST as postChat } from '@/app/api/chat/route';
import { GET as getGeocode } from '@/app/api/geocode/route';
import { POST as postPlan } from '@/app/api/plan/route';
import { aiRateLimiter } from '@/lib/rate-limit';
import { DEFAULT_PROFILE } from '@/lib/rules-engine';

describe('API Route Handlers', () => {
  beforeEach(() => {
    aiRateLimiter.reset();
    vi.restoreAllMocks();
  });

  it('GET /api/geocode validates query length and returns mocked cities', async () => {
    const badRes = await getGeocode(new Request('http://localhost/api/geocode?q=a'));
    expect(badRes.status).toBe(400);

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          results: [{ name: 'Lahore', latitude: 31.5497, longitude: 74.3436, country: 'Pakistan' }],
        }),
        { status: 200 },
      ),
    );

    const okRes = await getGeocode(new Request('http://localhost/api/geocode?q=Lahore'));
    expect(okRes.status).toBe(200);
    const data = (await okRes.json()) as { results: Array<{ name: string; latitude: number }> };
    expect(data.results[0]?.name).toBe('Lahore');
    expect(data.results[0]?.latitude).toBe(31.55);
  });

  it('GET /api/aqi rejects invalid coordinates and falls back to demo on upstream error', async () => {
    const badRes = await getAqi(new Request('http://localhost/api/aqi?lat=999&lon=74'));
    expect(badRes.status).toBe(400);

    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network down'));

    const fallbackRes = await getAqi(
      new Request('http://localhost/api/aqi?lat=31.55&lon=74.34&name=Lahore'),
    );
    expect(fallbackRes.status).toBe(200);
    const body = (await fallbackRes.json()) as { isDemo: boolean; source: string };
    expect(body.isDemo).toBe(true);
    expect(body.source).toBe('demo');
  });

  it('POST /api/plan validates body and returns fallback plan when GEMINI_API_KEY is unset', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const badRes = await postPlan(
      new Request('http://localhost/api/plan', {
        method: 'POST',
        body: JSON.stringify({ invalid: true }),
      }),
    );
    expect(badRes.status).toBe(400);

    const validRes = await postPlan(
      new Request('http://localhost/api/plan', {
        method: 'POST',
        body: JSON.stringify({
          location: { name: 'Lahore', latitude: 31.55, longitude: 74.34 },
          profile: DEFAULT_PROFILE,
          preferences: ['I have a toddler'],
          currentUsAqi: 185,
          hourlySummary: [
            { hourLabel: '08:00', usAqi: 185, suitability: 'avoid', temperatureC: 10, windKmh: 4 },
            {
              hourLabel: '13:00',
              usAqi: 105,
              suitability: 'caution',
              temperatureC: 16,
              windKmh: 9,
            },
          ],
          bestWindow: '13:00–14:00',
          worstWindow: '08:00–09:00',
          ventilationHeadline: 'Keep windows closed',
          dataAsOf: '2026-11-29T06:00:00Z',
          isDemo: false,
        }),
      }),
    );
    expect(validRes.status).toBe(200);
    const data = (await validRes.json()) as { isFallback: boolean };
    expect(data.isFallback).toBe(true);
    vi.unstubAllEnvs();
  });

  it('POST /api/chat validates body and returns fallback chat reply', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const res = await postChat(
      new Request('http://localhost/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: 'Should I open windows?',
          history: [],
          context: {
            locationName: 'Lahore',
            usAqi: 185,
            categoryLabel: 'Unhealthy',
            dominantPollutant: 'PM2.5',
            suitability: 'avoid',
            ventilationAdvice: 'Keep windows closed.',
            dataAsOf: '2026-11-29T06:00:00Z',
            isDemo: false,
            liveAvailable: true,
            sensitivities: [],
          },
        }),
      }),
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as { isFallback: boolean; badgeLabel: string };
    expect(data.isFallback).toBe(true);
    expect(data.badgeLabel).toContain('Rule-based guidance');
    vi.unstubAllEnvs();
  });
});
