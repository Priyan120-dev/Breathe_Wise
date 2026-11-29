# BreatheWise — Testing Audit Report

**Auditor:** Agent 4 (Testing Auditor)  
**Date:** 2026-11-29  
**Scope:** Automated test suite (`tests/`), branch coverage of `lib/` and `app/api/`, component & user-flow tests, test isolation, and CI pipeline (`.github/workflows/ci.yml`).

---

## 1. Testing Audit Checklist (14 Items)

| #   | Check                                                                                 | Status   | Evidence                                                                                                                                                                                                                                                                                                                                                           |
| --- | ------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Real test count & passing status (`npm test`)                                         | **PASS** | `npm test` (`vitest run`): **11 test files, 66 tests passed (0 failed)** in 11.75s (50 baseline tests across 9 files + 12 new tests in `tests/unit/coverage-gaps.test.ts` + 4 tests in `tests/components/a11y-routes.test.tsx`).                                                                                                                                   |
| 2   | Automated code coverage (`npx vitest run --coverage`)                                 | **FAIL** | Command exited with code 1: `MISSING DEPENDENCY Cannot find dependency '@vitest/coverage-v8'`. `vitest.config.ts:12-15` configures `provider: 'v8'` and `.gitignore:14` ignores `/coverage/`, but `@vitest/coverage-v8` is absent from `package.json` `devDependencies`.                                                                                           |
| 3   | Rules engine & AQI boundary coverage                                                  | **PASS** | `tests/unit/core.test.ts:33-83` (US AQI 0/50/51/100/101/150/151/200/201/300/301, sensitive household thresholds, 2h windows, ventilation, commute ranking); `tests/unit/data-confidence.test.tsx:74-115` (station-higher caution only); `tests/unit/coverage-gaps.test.ts` (`null` AQI & all 7 European AQI ranges).                                               |
| 4   | Input/output Zod `.strict()` validators                                               | **PASS** | `tests/unit/core.test.ts:107-115` and `tests/unit/security-hardening.test.ts:198-280` test `HouseholdProfileSchema`, `LocationPointSchema`, `GeocodeQuerySchema`, `AqiQuerySchema`, `PlanRequestSchema`, `ChatRequestSchema`, `GeminiPlanOutputSchema`, and `GeminiChatOutputSchema`.                                                                              |
| 5   | Rate limiter sliding-window & 429 headers                                             | **PASS** | `tests/unit/security-and-fallback.test.ts:41-52` (`InMemoryRateLimiter` window & expiry) and `tests/unit/security-hardening.test.ts:172-196` (20 reqs/IP allowed, 21st returns `429` with `Retry-After`).                                                                                                                                                          |
| 6   | Gemini fallback chain (`missing_key`, `403`, `404`, `429`, `timeout`, `schema_error`) | **PASS** | `tests/unit/chat-assistant.test.tsx:171-244` tests `missing_key`, `schema_error`, `403`, `404`, `429` (`rate_limit`), and `GeminiTimeoutError` (`timeout`) via `generateChatReplyWithFallback` and `classifyFallbackReason`; `tests/unit/security-and-fallback.test.ts:98-140` covers plan & chat `missing_key` fallback.                                          |
| 7   | `localStorage` corruption & schema validation                                         | **PASS** | `tests/unit/security-and-fallback.test.ts:20-38` (corrupt JSON in profile/habits, export/clear) and `tests/unit/coverage-gaps.test.ts` (valid JSON with schema-invalid profile falls back to `DEFAULT_PROFILE`).                                                                                                                                                   |
| 8   | API failure modes (timeout, 5xx, malformed JSON, 413 body cap, missing key)           | **PASS** | `tests/api/routes.test.ts` (`/api/geocode` 400, `/api/aqi` 400 & demo fallback, `/api/plan` 400/200, `/api/chat` 200); `tests/unit/security-hardening.test.ts:94-170` (413 body caps & 400 `INVALID_JSON`); `tests/unit/coverage-gaps.test.ts` (`fetchLiveAqiAndWeather` 503, `searchCities` `AbortError`, `/api/geocode` 502, `/api/station` 502).                |
| 9   | Component loading, error, and success states                                          | **PASS** | `tests/components/views.test.tsx` (`DashboardView` success, `ChatAssistantView` 429 error); `tests/components/map.test.tsx` (coordinate validation & empty/valid render); `tests/unit/coverage-gaps.test.ts` (`DailyPlannerView` loading/error/retry/cache, `CommuteView` skeleton loading & success, `DashboardView` error & retry, `IndoorToolkitView` filters). |
| 10  | User flow: select city & change household profile                                     | **PASS** | `tests/components/views.test.tsx:56-92` (`CitySearch` combobox keyboard selection); `tests/unit/coverage-gaps.test.ts` (`ProfileModal` 3-step flow updating sensitivities + commute mode and persisting to `localStorage`).                                                                                                                                        |
| 11  | User flow: regenerate plan, send chat message, toggle habit                           | **PASS** | `tests/unit/coverage-gaps.test.ts` (`DailyPlannerView` `sessionStorage` cache hit, `Regenerate plan`, preference chip toggle); `tests/unit/chat-assistant.test.tsx:126-169` (multi-turn chat history); `tests/components/views.test.tsx:94-114` (`HabitTrackerView` checkbox toggle).                                                                              |
| 12  | No real API keys or live network required                                             | **PASS** | All `fetch` calls are stubbed with `vi.spyOn(globalThis, 'fetch')`, `@google/genai` is mocked via `vi.mock('@google/genai')`, and `GEMINI_API_KEY` / `OPENAQ_API_KEY` are stubbed with `vi.stubEnv`.                                                                                                                                                               |
| 13  | No flaky real-timer waits                                                             | **PASS** | `tests/unit/coverage-gaps.test.ts` uses `vi.useFakeTimers()` + `vi.advanceTimersByTimeAsync(1000)` for `fetchJsonWithRetry` backoff tests (`lib/openmeteo.ts:49`), and `vi.useRealTimers()` in `afterEach`.                                                                                                                                                        |
| 14  | CI workflow runs typecheck, lint, test, build                                         | **PASS** | `.github/workflows/ci.yml:15-34` runs Node 20, `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` on `push` and `pull_request` with no secrets required.                                                                                                                                                                               |

---

## 2. Coverage Summary (`lib/` and `app/api/`)

- **Automated percentage measurement:** **Blocked** — `npx vitest run --coverage` could not execute because `@vitest/coverage-v8` is not installed in `package.json` (`devDependencies`).
- **Observed branch coverage by module (via test inspection):**
  - `lib/aqi.ts`, `lib/rei.ts`, `lib/rules-engine.ts`, `lib/source-comparison.ts`: High branch coverage across AQI boundaries, REI math, sensitive household thresholds, station-higher caution asymmetry, and null fallbacks.
  - `lib/validation.ts`, `lib/rate-limit.ts`, `lib/prompts.ts`, `lib/api-helpers.ts`: High branch coverage across `.strict()` schemas, sliding-window rate limits, delimiter/control-char sanitization, 413 body-size caps, and 400 malformed JSON.
  - `lib/gemini.ts`: Covers `missing_key`, `403`, `404`, `429`, `timeout`, `schema_error`, and valid JSON output.
  - `lib/openmeteo.ts` & `lib/openaq.ts`: Covers success, 5xx retry failure, `AbortError` timeout, missing `OPENAQ_API_KEY`, and OpenAQ 500 error propagation.
  - `app/api/{aqi,chat,geocode,plan,station}/route.ts`: All 5 route handlers have direct unit/integration tests for valid requests, 400 validation errors, and upstream/fallback behavior.

---

## 3. Fixes Made

Created **`tests/unit/coverage-gaps.test.ts`** (12 new tests, all passing):

- **`DailyPlannerView`**: verified `sessionStorage` cache hit on remount, cache bypass on `Regenerate plan`, preference chip re-fetch, REI explanation toggle, and 503 error banner + retry recovery.
- **`IndoorToolkitView`**: verified budget (`medium` vs `all`) and concern (`no2`) filtering.
- **`CommuteView`**: verified loading skeleton state while `/api/aqi` is pending and ranked commute card rendering once resolved.
- **`DashboardView` + `ProfileModal`**: verified `/api/aqi` 500 error alert + retry recovery, and the 3-step `ProfileModal` flow persisting `sensitivities` and `commuteMode` to `localStorage`.
- **Upstream failure modes**: verified `fetchLiveAqiAndWeather` 503 retry rejection, `searchCities` `AbortError` timeout rejection (using `vi.useFakeTimers()`), `GET /api/geocode` 502 `UPSTREAM_UNAVAILABLE`, and `GET /api/station` 502 `OPENAQ_UNAVAILABLE` when `OPENAQ_API_KEY` is set.
- **Boundary fallbacks**: verified `getUsAqiCategory(null)`, `classifySuitability(null, DEFAULT_PROFILE)`, all `getEuropeanAqiLabel` ranges, and `loadProfile()` schema-invalid `localStorage` fallback.

---

## 4. Remaining Items

1. **Install `@vitest/coverage-v8` (`^3.1.3`)** in `package.json` `devDependencies` (not modified by this agent due to file ownership) so `npx vitest run --coverage` can produce quantitative line/branch/function percentages for `lib/` and `app/api/`.
2. **Formatting & concurrent-edit checks:** `npx eslint tests/unit/coverage-gaps.test.ts` passed with 0 errors/warnings; however, repo-wide `npm run format:check` reports style differences across 44 files, and concurrent edits by other audit agents caused 1 lint error in `lib/aqi.ts` and 1 typecheck error in `tests/components/a11y-routes.test.tsx` at the time of this run.
3. **Optional future tests:** Add a `DashboardView` stale-data banner test (`fetchedAt` > 30 minutes ago) and end-to-end Playwright smoke tests if a browser test runner is added later.

---

## 5. Readiness Estimate

**86 / 100**

_Disclaimer: This estimate reflects the automated Vitest + jsdom/mocked-fetch test suite (66/66 tests passing across 11 files) and CI configuration observed in this session. Quantitative line/branch coverage percentages could not be generated because `@vitest/coverage-v8` is missing from `package.json`, and live-network / real-browser E2E behavior is outside the mocked unit/component suite._
