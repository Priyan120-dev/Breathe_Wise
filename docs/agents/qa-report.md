# QA & Testing Report — BreatheWise

**Role:** Testing & QA Engineer (sequential review phase)  
**Date:** 2026-11-29  

## 1. Automated Test Suite (`npm test` via Vitest)
All **4 test files / 22 tests** pass:

- `tests/unit/core.test.ts` (9 tests):
  - US AQI category boundaries (`0`, `50`, `51`, `100`, `101`, `150`, `151`, `200`, `201`, `300`, `301`), European AQI labels, suitability labels.
  - Rules engine sensitivity adjustments (`child` profile shifts AQI 120 from `caution` to `avoid`), best/worst 2-hour window selection, ventilation advice (`open`/`brief`/`keep_closed`), commute ranking under severe smog.
  - REI calculation (`minutes/60 * weight`) and usual-vs-suggested comparison.
  - Strict `zod` validation rejecting out-of-range coordinates and unknown properties.
- `tests/unit/security-and-fallback.test.ts` (5 tests):
  - `localStorage` wrapper recovery from corrupt JSON, export, and clear.
  - Sliding-window `InMemoryRateLimiter` enforcement and recovery after window expiry.
  - Prompt builder control-character stripping and `<UNTRUSTED_...>` delimiter isolation.
  - Gemini fallback returning `isFallback: true` and `"Rule-based guidance (AI unavailable)"` when `GEMINI_API_KEY` is unset, plus `medicalNotice` on health queries.
- `tests/api/routes.test.ts` (4 tests):
  - `/api/geocode` query validation and coordinate rounding.
  - `/api/aqi` invalid coordinate rejection (HTTP 400) and graceful fallback to `"Demo data (not live)"` on upstream failure.
  - `/api/plan` schema validation and fallback mode.
  - `/api/chat` schema validation and fallback mode.
- `tests/components/views.test.tsx` (4 tests):
  - `DashboardView` rendering + `vitest-axe` zero violations.
  - `CitySearch` ARIA combobox keyboard navigation (`ArrowDown`, `Enter`).
  - `HabitTrackerView` toggle persistence + `vitest-axe` zero violations.
  - `ChatAssistantView` API error handling + `vitest-axe` zero violations.
- `tests/components/map.test.tsx` (5 tests, mocking `leaflet` in `jsdom`):
  - Accessible `role="region"` map container, `aria-live="polite"` location summary, OpenStreetMap attribution, and `DivIcon` marker containing AQI number + category text.
  - Coordinate input validation rejecting out-of-range latitude (`95`) with `role="alert"`.
  - Error state on `DashboardView` when `/api/aqi` returns HTTP 500.
  - Clean `map.remove()` on unmount and safe remount.
  - `vitest-axe` zero violations on `AirQualityMap`.

## 2. Bug Found & Fixed During QA
- `BreatheWiseContext.tsx` threw `TypeError: Cannot read properties of undefined (reading 'matches')` in jsdom when `window.matchMedia` was not defined before `BreatheWiseProvider` mounted. Fixed with defensive `typeof window.matchMedia === 'function'` guard and ordered `setupMatchMedia()` after `vi.restoreAllMocks()` in `views.test.tsx`.
