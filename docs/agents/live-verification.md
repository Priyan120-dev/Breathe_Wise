# Live-Path Verification Report — BreatheWise

**Role:** Agent A (Live-Path Verifier)  
**Date:** 2026-11-29  
**Environment:** Windows, Next.js 15.5.29 production server (`next start -p 3201`)

## 1. Pre-flight & Build Checks

| Check | Result | Notes |
| --- | --- | --- |
| `.env.local` presence (`Test-Path .env.local`) | **Pass (`True`)** | File exists; contents were never read, printed, or logged. |
| Production build (`npm run build`) | **Pass (exit 0)** | Compiled cleanly; 14/14 static/dynamic routes built without errors. |
| Production server start/stop (`next start -p 3201`) | **Pass** | Started cleanly (`Ready in 1384ms`), served all probes, and stopped cleanly in the same command. |
| All 7 page routes (`/`, `/planner`, `/toolkit`, `/commute`, `/assistant`, `/tracker`, `/about`) | **Pass (HTTP 200)** | All 7 routes returned HTTP 200 from the production server. |

## 2. Live API Verification

> **Sandbox note:** When run inside the standard sandbox (`BypassSandbox: false`), outbound network requests are blocked: `/api/geocode` returned HTTP 502 (`UPSTREAM_UNAVAILABLE`) and `/api/aqi` fell back gracefully to `isDemo: true`, `source: "demo"`. Re-running the same probe with `BypassSandbox: true` verified live upstream Open-Meteo responses.

| Endpoint / Target | Mode | HTTP | Result & Observed Fields |
| --- | --- | --- | --- |
| `GET /api/geocode?q=Delhi` | Live (`BypassSandbox: true`) | `200` | 8 results; top match: `Delhi, India` (`28.65, 77.23`) |
| `GET /api/geocode?q=Lahore` | Live (`BypassSandbox: true`) | `200` | 8 results; top match: `Lahore, Pakistan` (`31.56, 74.35`) |
| `GET /api/geocode?q=Beijing` | Live (`BypassSandbox: true`) | `200` | 8 results; top match: `Beijing, China` (`39.91, 116.4`) |
| `GET /api/geocode?q=Reykjavik` | Live (`BypassSandbox: true`) | `200` | 2 results; top match: `Reykjavik, Iceland` (`64.14, -21.9`) |
| `GET /api/aqi?lat=28.65&lon=77.23&name=Delhi&country=India` | Live (`BypassSandbox: true`) | `200` | `isDemo: false`, `source: "open-meteo-cams"`, `dataAsOf: "2026-11-29T12:30"`, `timezone: "Asia/Kolkata"`, `hourlyCount: 36`. Current: `usAqi: 234` (`Very Unhealthy`), `europeanAqi: 127`, `pm2_5: 71.9`, `pm10: 73.3`, `nitrogen_dioxide: 16.7`, `ozone: 207`, `sulphur_dioxide: 66.8`, `carbon_monoxide: 698`, `temperatureC: 22.3`, `humidityPct: 53`, `windKmh: 3.2`, `precipitationMm: 0`. |
| `POST /api/plan` | Production server (`BypassSandbox: true`) | `200` | `isFallback: true`, `badgeLabel: "Rule-based guidance (AI unavailable)"`, `summary` (123 chars), `slots` (4 slots), `reiComparison`, `generatedAt`. Live Gemini key is not configured/available in `.env.local`, so fallback path and badge were verified. |
| `POST /api/chat` | Production server (`BypassSandbox: true`) | `200` | `isFallback: true`, `badgeLabel: "Rule-based guidance (AI unavailable)"`, `reply` (142 chars), `actionBullets` (3 items). Live Gemini key is not configured/available in `.env.local`, so fallback path and badge were verified. |

## 3. Not Testable in This Environment

| Item | Status | Reason & Gap |
| --- | --- | --- |
| Live Gemini responses (`isFallback: false` + live Zod validation on `/api/plan` and `/api/chat`) | **Not testable** | `GEMINI_API_KEY` is not configured/available for live calls in `.env.local`; both endpoints returned `isFallback: true` with `"Rule-based guidance (AI unavailable)"`. |
| Browser responsive layout (`360px`, `768px`, `1440px`) across `/`, `/planner`, `/toolkit`, `/commute`, `/assistant`, `/tracker`, `/about` | **Not testable** | Browser subagent tool and Playwright (`no-playwright`) are unavailable in this agent environment. |
| Interactive browser keyboard-only navigation (city combobox, tabs, modal focus trap & `Esc`) | **Not testable** | Browser subagent / Playwright unavailable here (jsdom component tests for `CitySearch` combobox and `vitest-axe` are covered separately in `tests/components/views.test.tsx`). |
