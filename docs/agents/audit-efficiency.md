# BreatheWise — Efficiency Audit Report

**Agent:** Agent 3 (Efficiency Auditor)  
**Scope:** Runtime performance, caching, bundle size, asset optimization, and API/LLM bounding  
**Build & Verification:** `npm run build` (`Next.js 15.5.29`) exited `0`

---

## 12-Item Efficiency Checklist

| #   | Check                                                            | Status                | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --- | ---------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Parallel upstream fetches**                                    | **PASS**              | `lib/openmeteo.ts:144-147` fetches air-quality and weather endpoints concurrently via `Promise.all([fetchJsonWithRetry(aqUrl.toString(), 1), fetchJsonWithRetry(wxUrl.toString(), 1)])`. On the client, `components/providers/BreatheWiseContext.tsx:171-172` & `231-234` dispatches `fetchAqi` (`/api/aqi`) and `fetchStation` (`/api/station`) concurrently without sequential `await` waterfalls.                                                                                                                                                                                        |
| 2   | **Response caching with TTL**                                    | **PASS**              | `lib/openmeteo.ts:10-20, 58-61, 104-108, 225` caches AQI+weather payloads for 15 minutes (`CACHE_TTL_MS = 15 * 60 * 1000`) and geocoding results for 1 hour (`GEOCODE_TTL_MS = 60 * 60 * 1000`), keyed by 2dp-rounded coordinates (`roundCoord`) or normalized query. `lib/openaq.ts:7-14, 94-97, 155-159` caches OpenAQ station lookups (including `null` misses) for 15 minutes (`STATION_CACHE_TTL_MS`).                                                                                                                                                                                 |
| 3   | **In-flight request de-duplication**                             | **PASS**              | `lib/openmeteo.ts:21-22, 63-93, 110-235` uses `inFlightAqi` and `inFlightGeocode` `Map`s with `try/finally` cleanup so concurrent requests for the same key share one upstream fetch. `lib/openaq.ts:15, 99-169` uses `inFlightStation` similarly.                                                                                                                                                                                                                                                                                                                                          |
| 4   | **Debounced city search**                                        | **PASS**              | `components/dashboard/CitySearch.tsx:20-45` debounces `/api/geocode` requests by `300` ms (`setTimeout` + `clearTimeout` cleanup) and skips queries shorter than 2 characters (`trimmed.length < 2`).                                                                                                                                                                                                                                                                                                                                                                                       |
| 5   | **Unnecessary re-render prevention (`useMemo` / `useCallback`)** | **PASS** (minor note) | `BreatheWiseContext.tsx:113-247` memoizes `fetchAqi`, `fetchStation`, `selectLocation`, `updateProfile`, `setAqiScale`, `toggleTheme`, `refreshAqi`, `refreshStation`, and `resetAllData` via `useCallback`, and memoizes `stationComparison` and `aqiData` via `useMemo`. `AirQualityMap.tsx:42-63` memoizes `markerIcon` (`useMemo`), and `DailyPlannerView.tsx:24-93` memoizes `cacheKey` and `fetchPlan`. _Minor observation:_ `BreatheWiseContext.tsx:250-275` passes an inline object literal to `BreatheWiseContext.Provider value={{ ... }}` rather than a `useMemo`-wrapped value. |
| 6   | **Heavy components lazy-loaded**                                 | **PASS**              | `components/dashboard/DashboardView.tsx:13-19` lazy-loads `AirQualityMap` (which imports `leaflet` and `leaflet/dist/leaflet.css`) via `next/dynamic(..., { ssr: false, loading: () => <Skeleton className="h-[390px] w-full" /> })`.                                                                                                                                                                                                                                                                                                                                                       |
| 7   | **Bundle size per route (`next build`)**                         | **PASS**              | Verified via `npm run build` (`Next.js 15.5.29`): shared First Load JS is `103 kB`; all page routes are `104–148 kB` First Load JS (exact table below).                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 8   | **No unused client JS or large dependencies**                    | **PASS**              | `package.json:17-25` has 7 runtime dependencies (`@google/genai`, `leaflet`, `lucide-react`, `next`, `react`, `react-dom`, `zod`). No heavy charting library is bundled—`components/dashboard/HourlyChart.tsx:39-100` renders a lightweight native `<svg>` chart. `leaflet` is isolated to the lazy-loaded map component.                                                                                                                                                                                                                                                                   |
| 9   | **Fonts & image/SVG assets optimized**                           | **PASS**              | `app/globals.css:37, 43` uses system font stacks (`system-ui, ...` and `ui-monospace, ...`) with zero external font requests. `public/logo-mark.svg` (`791 B`) and `app/icon.svg` (`660 B`) are both under 2 KB; `components/brand/Logo.tsx` uses inline SVG. No large raster assets exist.                                                                                                                                                                                                                                                                                                 |
| 10  | **API payloads trimmed & request bodies capped**                 | **PASS**              | `lib/openmeteo.ts:190` slices hourly data to 48 hours; `lib/openmeteo.ts:69` caps geocode results at `count=8`. `DailyPlannerView.tsx:56-62` sends only 24 hours of 5 summary fields to `/api/plan`. `app/api/plan/route.ts:7` (`32 * 1024` bytes) and `app/api/chat/route.ts:7` (`16 * 1024` bytes) enforce strict body-size limits.                                                                                                                                                                                                                                                       |
| 11  | **LLM calls bounded (timeouts, history cap, session cache)**     | **PASS**              | `lib/gemini.ts:18, 168, 222-237` enforces `GEMINI_TIMEOUT_MS = 12_000` via `Promise.race` (Gemini) and `AbortController` (Grok). Chat history is capped at 6 turns on both client (`ChatAssistantView.tsx:41`) and prompt builder (`lib/prompts.ts:77`, schema `.max(8)` in `lib/validation.ts:138`). `DailyPlannerView.tsx:24-43, 83-85` caches generated plans in `window.sessionStorage` keyed by location, date, profile, and preferences.                                                                                                                                              |
| 12  | **No N+1 client calls & bounded upstream timeouts**              | **PASS**              | Client issues one `/api/aqi` + `/api/station` pair per location/profile change (`BreatheWiseContext.tsx:169-173`) with no per-hour or per-pollutant fetches. Upstream requests use `AbortController` timeouts of `8000` ms (`lib/openmeteo.ts:12`, `lib/openaq.ts:6`). _Note:_ `lib/openaq.ts:125-139` probes up to 25 nearby stations sequentially until a PM2.5 reading is found (usually 1–2 requests, cached for 15 min).                                                                                                                                                               |

---

## Production Bundle Sizes (`npm run build`)

Observed from `next build` (`Next.js 15.5.29`):

| Route                                                                | Size         | First Load JS | Type          |
| -------------------------------------------------------------------- | ------------ | ------------- | ------------- |
| `/`                                                                  | `7.75 kB`    | `148 kB`      | Static (`○`)  |
| `/_not-found`                                                        | `993 B`      | `104 kB`      | Static (`○`)  |
| `/about`                                                             | `2.97 kB`    | `106 kB`      | Static (`○`)  |
| `/assistant`                                                         | `2.97 kB`    | `143 kB`      | Static (`○`)  |
| `/commute`                                                           | `1.33 kB`    | `141 kB`      | Static (`○`)  |
| `/planner`                                                           | `2.83 kB`    | `143 kB`      | Static (`○`)  |
| `/toolkit`                                                           | `4.42 kB`    | `144 kB`      | Static (`○`)  |
| `/tracker`                                                           | `5.42 kB`    | `145 kB`      | Static (`○`)  |
| `/icon.svg`                                                          | `0 B`        | `0 B`         | Static (`○`)  |
| `/api/aqi`, `/api/chat`, `/api/geocode`, `/api/plan`, `/api/station` | `135 B` each | `103 kB`      | Dynamic (`ƒ`) |

**Shared First Load JS:** `103 kB` (`chunks/255-73938ce8a8eac1ad.js` `46.6 kB`, `chunks/4bd1b696-c023c6e3521b1417.js` `54.2 kB`, other shared chunks `2.5 kB`).

---

## Fixes Applied & Remaining Non-Blocking Items

- **Code fixes applied in this audit:** None required; all 12 efficiency checks pass.
- **Remaining non-blocking optimization opportunities:**
  1. Memoize the `BreatheWiseContext.Provider` value object in `components/providers/BreatheWiseContext.tsx:250-275` with `useMemo` to avoid re-rendering context consumers on unrelated provider updates.
  2. Optionally cap the station probe loop in `lib/openaq.ts:125` (e.g., `locs.slice(0, 5)`) and add a max-entries bound on the in-memory `Map` caches in `lib/openmeteo.ts` and `lib/openaq.ts` for long-lived Node processes.

---

## Readiness Estimate

**Efficiency Readiness: 95 / 100**

_Disclaimer:_ This score is an engineering estimate based on static code inspection and `next build` bundle analysis in this workspace; it does not include live production profiling (Lighthouse/Web Vitals) or load testing under concurrent traffic.
