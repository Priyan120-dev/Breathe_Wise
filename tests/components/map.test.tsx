import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { AirQualityMap } from '@/components/dashboard/AirQualityMap';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { BreatheWiseProvider } from '@/components/providers/BreatheWiseContext';
import { buildDemoAqiPayload } from '@/lib/demo-data';

const mockRemove = vi.fn();
const mockSetView = vi.fn();
const mockZoomIn = vi.fn();
const mockZoomOut = vi.fn();
const mockSetLatLng = vi.fn();
const mockSetIcon = vi.fn();
const capturedDivIcons: Array<{ html?: string }> = [];

vi.mock('leaflet', () => {
  class LeafletMap {
    on = vi.fn();
    setView = mockSetView;
    getZoom = vi.fn(() => 11);
    zoomIn = mockZoomIn;
    zoomOut = mockZoomOut;
    remove = mockRemove;
  }
  class TileLayer {
    addTo = vi.fn(() => this);
  }
  class DivIcon {
    options: { html?: string };
    constructor(opts: { html?: string }) {
      this.options = opts;
      capturedDivIcons.push(opts);
    }
  }
  class Marker {
    addTo = vi.fn(() => this);
    setLatLng = mockSetLatLng;
    setIcon = mockSetIcon;
  }
  return { LeafletMap, TileLayer, DivIcon, Marker };
});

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

describe('AirQualityMap accessibility & behavior', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setupMatchMedia();
    window.localStorage.clear();
    mockRemove.mockClear();
    mockSetView.mockClear();
    capturedDivIcons.length = 0;
  });

  it('renders accessible region, live summary, OSM attribution, and marker with AQI number + category', async () => {
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    render(
      <BreatheWiseProvider>
        <AirQualityMap />
      </BreatheWiseProvider>,
    );

    expect(
      screen.getByRole('region', { name: /Interactive air quality map/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/OpenStreetMap contributors/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText(/Selected Location Summary/i)).toBeInTheDocument();
      expect(screen.getByText(new RegExp(`${demo.current.usAqi} US AQI`))).toBeInTheDocument();
    });

    const latestIconHtml = capturedDivIcons[capturedDivIcons.length - 1]?.html ?? '';
    expect(latestIconHtml).toContain(String(demo.current.usAqi));
    expect(latestIconHtml).toMatch(/Good|Caution|Avoid/);
  });

  it('validates coordinate inputs and rejects out-of-range latitude', async () => {
    const user = userEvent.setup();
    const demo = buildDemoAqiPayload();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(demo), { status: 200 }));

    render(
      <BreatheWiseProvider>
        <AirQualityMap />
      </BreatheWiseProvider>,
    );

    const latInput = screen.getByLabelText('Latitude');
    await user.clear(latInput);
    await user.type(latInput, '95');
    await user.click(screen.getByRole('button', { name: /Check this spot/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/-90 and 90/i);
    // Ensure invalid coordinate did not trigger /api/aqi?lat=95
    expect(fetchSpy.mock.calls.some(([url]) => String(url).includes('lat=95'))).toBe(false);
  });

  it('shows error state on DashboardView when /api/aqi fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Server error', { status: 500 }));

    render(
      <BreatheWiseProvider>
        <DashboardView />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Unable to load air quality/i)).toBeInTheDocument();
    });
  });

  it('cleans up Leaflet map cleanly on unmount and remount', () => {
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { unmount } = render(
      <BreatheWiseProvider>
        <AirQualityMap />
      </BreatheWiseProvider>,
    );
    unmount();
    expect(mockRemove).toHaveBeenCalledTimes(1);

    render(
      <BreatheWiseProvider>
        <AirQualityMap />
      </BreatheWiseProvider>,
    );
    expect(
      screen.getByRole('region', { name: /Interactive air quality map/i }),
    ).toBeInTheDocument();
  });

  it('passes axe accessibility checks on AirQualityMap', async () => {
    const demo = buildDemoAqiPayload();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify(demo), { status: 200 }),
    );

    const { container } = render(
      <BreatheWiseProvider>
        <AirQualityMap />
      </BreatheWiseProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Selected Location Summary/i)).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
