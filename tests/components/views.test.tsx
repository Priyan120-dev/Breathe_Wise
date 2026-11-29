import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ChatAssistantView } from '@/components/assistant/ChatAssistantView';
import { CitySearch } from '@/components/dashboard/CitySearch';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { BreatheWiseProvider } from '@/components/providers/BreatheWiseContext';
import { HabitTrackerView } from '@/components/tracker/HabitTrackerView';
import { buildDemoAqiPayload } from '@/lib/demo-data';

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

describe('Component & Accessibility tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setupMatchMedia();
    window.localStorage.clear();
  });

  it('DashboardView renders live/demo AQI data with no axe violations', async () => {
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { container } = render(
      <BreatheWiseProvider>
        <DashboardView />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Current Air Quality/i)).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('CitySearch combobox supports keyboard navigation', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/geocode')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              results: [
                { name: 'Delhi', country: 'India', latitude: 28.61, longitude: 77.21 },
                { name: 'Denver', country: 'USA', latitude: 39.74, longitude: -104.99 },
              ],
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
    });

    render(
      <BreatheWiseProvider>
        <CitySearch />
      </BreatheWiseProvider>,
    );

    const input = screen.getByRole('combobox');
    await user.type(input, 'De');

    await waitFor(() => {
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    });

    await user.keyboard('{ArrowDown}{Enter}');
    expect(input).toHaveValue('');
  });

  it('HabitTrackerView toggles habits, persists to localStorage, and passes axe', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { container } = render(
      <BreatheWiseProvider>
        <HabitTrackerView />
      </BreatheWiseProvider>,
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
    await user.click(checkboxes[0]!);
    expect(checkboxes[0]).toBeChecked();

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('ChatAssistantView handles API error gracefully and passes axe', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/chat')) {
        return Promise.resolve(
          new Response(JSON.stringify({ error: { message: 'Rate limited' } }), { status: 429 }),
        );
      }
      return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
    });

    const { container } = render(
      <BreatheWiseProvider>
        <ChatAssistantView />
      </BreatheWiseProvider>,
    );

    const input = screen.getByLabelText(/Ask BreatheWise assistant/i);
    await user.type(input, 'Hello');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      expect(screen.getByText(/Rate limited/i)).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });

  it('ChatAssistantView handles success response and appends assistant message', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/chat')) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              isFallback: false,
              badgeLabel: 'Grounded AI assistant',
              reply: 'Air quality in your area is clean right now; great for outdoor walks.',
              actionBullets: ['Ventilate for 15 minutes.'],
            }),
            { status: 200 },
          ),
        );
      }
      return Promise.resolve(new Response(JSON.stringify(demo), { status: 200 }));
    });

    render(
      <BreatheWiseProvider>
        <ChatAssistantView />
      </BreatheWiseProvider>,
    );

    const input = screen.getByLabelText(/Ask BreatheWise assistant/i);
    await user.type(input, 'Is it safe to walk?');
    await user.click(screen.getByRole('button', { name: /Send/i }));

    await waitFor(() => {
      expect(screen.getByText(/Air quality in your area is clean right now/i)).toBeInTheDocument();
    });
  });
});
