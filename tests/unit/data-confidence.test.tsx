import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { GET as getStation } from '@/app/api/station/route';
import { ChatAssistantView } from '@/components/assistant/ChatAssistantView';
import { DataConfidenceCard } from '@/components/dashboard/DataConfidenceCard';
import { BreatheWiseProvider } from '@/components/providers/BreatheWiseContext';
import { buildDemoAqiPayload } from '@/lib/demo-data';
import { DEFAULT_PROFILE, runRulesEngine } from '@/lib/rules-engine';
import { compareSources } from '@/lib/source-comparison';
import type { StationReading } from '@/types';

function setupMatchMedia() {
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
}

const nowMs = Date.parse('2026-11-29T12:00:00Z');

function makeStation(overrides: Partial<StationReading> = {}): StationReading {
  return {
    stationId: 101,
    stationName: 'Town Hall Monitor',
    distanceKm: 4.2,
    pm2_5: 22,
    units: 'µg/m³',
    measuredAt: '2026-11-29T11:30:00Z',
    ...overrides,
  };
}

describe('compareSources & Data Confidence', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    setupMatchMedia();
    window.localStorage.clear();
  });

  it('returns agree, differ, and model-only for valid, stale, distant, and mismatched-unit stations', () => {
    const agree = compareSources(20, makeStation({ pm2_5: 24 }), nowMs);
    expect(agree.status).toBe('agree');

    const differHigher = compareSources(20, makeStation({ pm2_5: 75 }), nowMs);
    expect(differHigher.status).toBe('differ');
    expect(differHigher.stationHigher).toBe(true);
    expect(differHigher.absDiff).toBe(55);

    const differLower = compareSources(80, makeStation({ pm2_5: 20 }), nowMs);
    expect(differLower.status).toBe('differ');
    expect(differLower.stationHigher).toBe(false);

    expect(compareSources(20, null, nowMs).status).toBe('model-only');
    expect(
      compareSources(20, makeStation({ measuredAt: '2026-11-29T07:00:00Z' }), nowMs).status,
    ).toBe('model-only');
    expect(compareSources(20, makeStation({ distanceKm: 30 }), nowMs).status).toBe('model-only');
    expect(compareSources(20, makeStation({ units: 'ppm' }), nowMs).status).toBe('model-only');
  });

  it('makes rules engine more cautious ONLY when station is higher and differs', () => {
    const demo = buildDemoAqiPayload();
    const baseRules = runRulesEngine(
      45,
      { ...demo.current.pollutants, pm2_5: 10 },
      demo.hourly,
      10,
      15,
      DEFAULT_PROFILE,
    );
    expect(baseRules.nowSuitability).toBe('good');
    expect(baseRules.cautionNote).toBeUndefined();

    const higherComp = compareSources(10, makeStation({ pm2_5: 85 }), nowMs);
    const cautiousRules = runRulesEngine(
      45,
      { ...demo.current.pollutants, pm2_5: 10 },
      demo.hourly,
      10,
      15,
      DEFAULT_PROFILE,
      higherComp,
    );
    expect(cautiousRules.nowSuitability).toBe('avoid');
    expect(cautiousRules.cautionNote).toBe(
      'A nearby station reads higher than the forecast model, so this advice is more cautious.',
    );

    // Station lower must NOT loosen advice
    const lowerComp = compareSources(85, makeStation({ pm2_5: 10 }), nowMs);
    const nonLoosened = runRulesEngine(
      170,
      { ...demo.current.pollutants, pm2_5: 85 },
      demo.hourly,
      10,
      15,
      DEFAULT_PROFILE,
      lowerComp,
    );
    expect(nonLoosened.nowSuitability).toBe('avoid');
    expect(nonLoosened.cautionNote).toBeUndefined();
  });

  it('/api/station hides gracefully when OPENAQ_API_KEY is unset and parses mocked OpenAQ v3', async () => {
    vi.stubEnv('OPENAQ_API_KEY', '');
    const unconf = await getStation(
      new Request('http://localhost/api/station?lat=31.55&lon=74.34'),
    );
    expect(unconf.status).toBe(200);
    expect(await unconf.json()).toEqual({ configured: false, station: null });

    vi.stubEnv('OPENAQ_API_KEY', 'test-openaq-key');
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [
              {
                id: 55,
                name: 'Civic Center',
                distance: 3200,
                sensors: [{ id: 9, parameter: { id: 2, name: 'pm25', units: 'µg/m³' } }],
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: [{ sensorsId: 9, value: 44.6, datetime: { utc: new Date().toISOString() } }],
          }),
          { status: 200 },
        ),
      );

    const okRes = await getStation(new Request('http://localhost/api/station?lat=31.55&lon=74.34'));
    expect(okRes.status).toBe(200);
    const body = (await okRes.json()) as { configured: boolean; station: StationReading };
    expect(body.configured).toBe(true);
    expect(body.station.stationName).toBe('Civic Center');
    expect(body.station.distanceKm).toBe(3.2);
  });

  it('DataConfidenceCard renders badge, disclosure, and passes axe; ChatAssistantView sends stationComparison only when configured', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    const freshStation = makeStation({
      pm2_5: 180,
      measuredAt: new Date().toISOString(),
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/station')) {
        return Promise.resolve(
          new Response(JSON.stringify({ configured: true, station: freshStation }), {
            status: 200,
          }),
        );
      }
      if (url.includes('/api/chat')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              isFallback: false,
              badgeLabel: 'Grounded AI assistant',
              reply: 'Station confirms elevated PM2.5.',
              actionBullets: ['Stay indoors.'],
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
    });

    const { container } = render(
      <BreatheWiseProvider>
        <DataConfidenceCard />
        <ChatAssistantView />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Sources differ/i)).toBeInTheDocument();
      expect(screen.getByText(/Town Hall Monitor/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /How is this calculated/i }));
    expect(screen.getByText(/Heuristic comparison/i)).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toEqual([]);

    const chatInput = screen.getByLabelText(/Ask BreatheWise assistant/i);
    await user.type(chatInput, 'Should I open windows?');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      const chatCall = fetchSpy.mock.calls.find(([u]) => String(u).includes('/api/chat'));
      expect(chatCall).toBeTruthy();
      const body = JSON.parse(String(chatCall?.[1]?.body)) as {
        context: { stationComparison?: { stationName: string } };
      };
      expect(body.context.stationComparison?.stationName).toBe('Town Hall Monitor');
    });
  });
});
