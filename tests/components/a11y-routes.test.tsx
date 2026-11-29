import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { CommuteView } from '@/components/commute/CommuteView';
import { AppShell } from '@/components/layout/AppShell';
import { DailyPlannerView } from '@/components/planner/DailyPlannerView';
import { BreatheWiseProvider } from '@/components/providers/BreatheWiseContext';
import { IndoorToolkitView } from '@/components/toolkit/IndoorToolkitView';
import { buildDemoAqiPayload } from '@/lib/demo-data';
import type { PlanResponse } from '@/types';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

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

function buildMockPlanResponse(): PlanResponse {
  return {
    isFallback: true,
    fallbackReason: 'missing_key',
    badgeLabel: 'Rule-based guidance (AI unavailable)',
    summary: 'Plan outdoor errands during the cleanest afternoon window.',
    slots: [
      {
        timeRange: '08:00–10:00',
        activity: 'Morning commute',
        suitability: 'caution',
        guidance: 'Prefer transit or indoor routes; wear a well-fitting N95 if walking.',
        indoorAlternative: 'Work from home if flexible.',
      },
      {
        timeRange: '14:00–16:00',
        activity: 'Outdoor errand or walk',
        suitability: 'good',
        guidance: 'Cleanest window of the day.',
      },
    ],
    reiComparison: {
      usualRei: 120,
      suggestedRei: 75,
      usualMinutesOutdoors: 60,
      suggestedMinutesOutdoors: 45,
      difference: 45,
      percentChange: -38,
      disclaimer: 'Indicative Relative Exposure Index comparison only.',
    },
    generatedAt: '2026-11-29T10:00:00.000Z',
  };
}

describe('Route Views & AppShell Accessibility (vitest-axe)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setupMatchMedia();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('DailyPlannerView passes axe with loaded plan and REI comparison', async () => {
    const demo = buildDemoAqiPayload();
    const mockPlan = buildMockPlanResponse();

    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/plan')) {
        return Promise.resolve(new Response(JSON.stringify(mockPlan), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
    });

    const { container } = render(
      <BreatheWiseProvider>
        <DailyPlannerView />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Relative Exposure Index/i)).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('IndoorToolkitView passes axe with filters and ventilation banner', async () => {
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { container } = render(
      <BreatheWiseProvider>
        <IndoorToolkitView />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Indoor Air Toolkit/i })).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('CommuteView passes axe with ranked commute options', async () => {
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { container } = render(
      <BreatheWiseProvider>
        <CommuteView />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Smart Commute & Sustainable Choices/i }),
      ).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('AppShell navigation passes axe and ProfileModal supports Escape focus return', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { container } = render(
      <BreatheWiseProvider>
        <AppShell>
          <div>
            <h1>Test Route Heading</h1>
            <p>Route content</p>
          </div>
        </AppShell>
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('main')).toBeInTheDocument();
    });

    const skipLink = screen.getByRole('link', { name: /Skip to main content/i });
    expect(skipLink).toHaveAttribute('href', '#main-content');

    const results = await axe(container);
    expect(results.violations).toEqual([]);

    const profileBtn = screen.getByRole('button', { name: /Edit household profile/i });
    await user.click(profileBtn);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(profileBtn).toHaveFocus();
  });
});
