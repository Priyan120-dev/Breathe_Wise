<p align="left">
  <img src="public/logo-mark.svg" alt="BreatheWise Exposure Dial logo" width="48" height="48" />
</p>

# BreatheWise — Urban Air Quality Assistant

> **PromptWars Challenge 6: Urban Air Quality Assistant**  
> Helping families and communities navigate severe winter smog and urban air pollution with deterministic safety rules, grounded AI planning, indoor air toolkits, and sustainable daily routines.

**Live Demo:** [https://breathewise-vert.vercel.app/](https://breathewise-vert.vercel.app/)

BreatheWise combines a **deterministic Rules Engine** with **grounded Gemini AI** (**"rules decide, AI explains"**). Hourly air-quality and weather forecasts from Open-Meteo are evaluated against your household's sensitivity profile to classify every hour as **Good**, **Caution**, or **Avoid**, identify the cleanest outdoor and ventilation windows, and rank commute options. Gemini receives only structured, verified JSON context and returns `zod`-validated JSON guidance—never fabricating readings, forecasts, or unverified CO₂/particle savings.

---

## Challenge Alignment

| Challenge Requirement                    | BreatheWise Implementation                                                                                                                                                                      |
| :--------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Severe winter smog & urban pollution** | Weather + wind inversion context (`buildInversionNote` in `lib/rules-engine.ts`), `PM2.5`/`NO₂` breakdowns, and a clearly badged representative winter-smog demo fallback (`lib/demo-data.ts`). |
| **Low-emission daily routines**          | AI Daily Planner (`/planner`) + Habit Tracker (`/tracker`) promoting transit, carpooling, combined trips, no-idling, and shifted errands.                                                       |
| **Indoor air quality hacks**             | Rules-driven window ventilation banner + safety-reviewed Indoor Toolkit (`/toolkit`), filterable by budget (`Free`, `Low`, `Medium`) and concern.                                               |
| **Sustainable alternatives**             | Smart Commute (`/commute`) ranks WFH, transit, carpool with recirculate, side-street walking, and cycling based on live AQI and accessibility notes.                                            |
| **Tailored to location & lifestyle**     | Debounced city search / 2dp geolocation + 3-step Household Profile modal (`components/layout/ProfileModal.tsx`) adjusting rules-engine thresholds for sensitive groups.                         |
| **Clearly explaining direct impact**     | Qualitative emission explanations + transparent **Relative Exposure Index (REI)** comparing "Your usual day" vs "Suggested day" (`lib/rei.ts`).                                                 |
| **Household & community sharing**        | Portable browser export (`/tracker`), transparent action checklists for families, and shareable guidance for school commutes and carpool groups.                                                |

---

## Architecture & Data Flow

```mermaid
flowchart LR
  User["Browser Client (Next.js App Router)"] -->|City Search| GeoAPI["/api/geocode"]
  User -->|2dp Lat/Lon| AqiAPI["/api/aqi"]
  User -->|Profile + Verified AQI| PlanAPI["/api/plan"]
  User -->|Chat + Context| ChatAPI["/api/chat"]

  GeoAPI --> OMGeo["Open-Meteo Geocoding API"]
  AqiAPI -->|Parallel GET| OMAQ["Open-Meteo Air Quality (CAMS)"]
  AqiAPI -->|Parallel GET| OMWx["Open-Meteo Weather Forecast"]

  AqiAPI -->|Normalized + Rules Engine| User
  PlanAPI -->|Rules + Prompt Builder| Gemini["Gemini API (@google/genai)"]
  ChatAPI -->|Untrusted-Delimited Prompt| Gemini
  Gemini -->|zod-validated JSON| PlanAPI
  Gemini -->|zod-validated JSON| ChatAPI
  PlanAPI -.->|Missing key / Error| Fallback["Rule-Based Template Fallback"]
```

For full data contracts and folder layout, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/DESIGN.md`](docs/DESIGN.md).

---

## Key Features

1. **Location & Air Dashboard (`/`)**
   - Debounced city search autocomplete (ARIA 1.2 combobox in `components/dashboard/CitySearch.tsx`) + recent cities + optional explicit-click "Use my location" (coordinates rounded to 2 decimal places).
   - Interactive **Leaflet (`2.0.0-beta.5`, pure ESM)** air-quality map (`components/dashboard/AirQualityMap.tsx`), dynamically loaded (`ssr: false`) with OpenStreetMap raster tiles (`© OpenStreetMap contributors`), a `DivIcon` marker showing AQI number + category symbol/label, click-to-explore, and a keyboard-accessible coordinate form + `aria-live` summary. _(Note: OpenStreetMap public tiles are used for demo/dev; production-scale deployments should use a tile provider with an SLA.)_
   - **Data Confidence Badge (`components/dashboard/DataConfidenceCard.tsx`, `/api/station`)**: Optional OpenAQ v3 ground-station PM2.5 check (`µg/m³` only, within `25 km` and `3 hours`) comparing Open-Meteo CAMS against the nearest station (`Sources agree`, `Sources differ`, `Model-only`). When a station reads higher, current-hour rules automatically adopt the more cautious reading. Gracefully hidden if `OPENAQ_API_KEY` is unset.
   - Current US AQI (with European AQI toggle), dominant pollutant, 6-pollutant breakdown (`PM2.5`, `PM10`, `NO₂`, `O₃`, `SO₂`, `CO`) with plain-language explanations, custom SVG hourly forecast chart (`components/dashboard/HourlyChart.tsx`) with non-color patterns + accessible data table, and weather/winter-inversion context.
   - Visible data source, `data as of` timestamp, last fetched time, refresh button, stale-data warning, skeleton loaders, and error retry.
2. **Household Profile (`components/layout/ProfileModal.tsx`)**
   - Skippable 3-step modal: sensitive members (`child`, `older_adult`, `respiratory`, `pregnancy`), commute mode & hours, school-run hour, home type, budget tier (`free` / `low` / `medium`), and purifier/mask availability.
   - Stricter AQI thresholds automatically apply when any sensitive group is selected.
3. **AI Daily Planner (`/planner`)**
   - Morning-to-night schedule built from `lib/rules-engine.ts` and narrated by Gemini, with **Best/Worst Windows**, **Relative Exposure Index (REI)** comparison, preference chips, session caching, and a Regenerate button.
4. **Indoor Air Toolkit (`/toolkit`)**
   - Live rules-driven window ventilation banner + static, safety-reviewed guidance (`content/indoor-toolkit.ts`: cooking exhaust, wet-cleaning, zero indoor burning, DIY MERV-13 box-fan, True-HEPA sizing, N95/FFP2 fit, honest houseplant note, and when to seek medical help).
5. **Smart Commute & Sustainable Choices (`/commute`)**
   - Rules-ranked alternatives (WFH, transit, carpool with recirculate, combining errands/no-idling, side-street walking, cycling) showing exposure trade-offs, qualitative environmental benefits, and accessibility notes.
6. **AI Lifestyle Assistant (`/assistant`)**
   - Grounded Q&A chat with suggestion chips, 6-turn history cap, prompt-injection delimiters, medical disclaimers, and automatic fallback to `"Rule-based guidance (AI unavailable)"` when `GEMINI_API_KEY` is unset.
7. **Impact & Habit Tracker (`/tracker`)**
   - Daily checklist of low-emission and indoor-protection habits (`content/habits.ts`), active streak counter, 7-day SVG bar chart, transparent "How we calculate" disclosure, JSON export, and "Clear all my data".
8. **About & Methodology (`/about`)**
   - Full transparency on CAMS modelled data caveats, REI formula, privacy guarantees, and medical disclaimer.

---

## How Impact Is Calculated

- **Relative Exposure Index (REI)** (`lib/rei.ts`):
  $$\text{REI} = \sum_{\text{segments}} \left(\frac{\text{minutes outdoors}}{60} \times \text{US AQI Category Weight}\right)$$
  Weights (`lib/aqi.ts`): `Good = 1`, `Moderate = 2`, `Unhealthy for Sensitive Groups = 3`, `Unhealthy = 4`, `Very Unhealthy = 5`, `Hazardous = 6`.
- **Assumptions & Framing**: REI is an indicative comparative planning metric—not a medical or personal inhaled-dose measurement. BreatheWise avoids unverified claims such as _"saves X kg CO₂"_ or _"prevents Y particles"_, presenting environmental benefits qualitatively alongside exposure trade-offs.

---

## Setup, Environment Variables & Scripts

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and optionally add your `GEMINI_API_KEY`:

   ```bash
   cp .env.example .env.local
   ```

   | Variable         | Required | Default            | Notes                                                                                                       |
   | :--------------- | :------- | :----------------- | :---------------------------------------------------------------------------------------------------------- |
   | `GEMINI_API_KEY` | Optional | _(empty)_          | Server-side only; never prefix with `NEXT_PUBLIC_`. If omitted, AI routes fall back to rule-based guidance. |
   | `GEMINI_MODEL`   | Optional | `gemini-2.5-flash` | Gemini model identifier used by `lib/gemini.ts`.                                                            |
   | `OPENAQ_API_KEY` | Optional | _(empty)_          | Server-side only (`X-API-Key` for OpenAQ v3 `/api/station`). If omitted, Data Confidence hides gracefully.  |

3. Start the development server:
   ```bash
   npm run dev
   ```

### Available Scripts (`package.json`)

| Script                 | Purpose                                                             |
| :--------------------- | :------------------------------------------------------------------ |
| `npm run dev`          | Start local Next.js dev server                                      |
| `npm run build`        | Build production bundle (`next build`)                              |
| `npm run start`        | Run production server (`next start`)                                |
| `npm run lint`         | Run ESLint across codebase (`eslint .`)                             |
| `npm run typecheck`    | Run strict TypeScript check (`tsc --noEmit`)                        |
| `npm test`             | Run Vitest unit, API, component & `vitest-axe` tests (`vitest run`) |
| `npm run test:watch`   | Run Vitest in watch mode                                            |
| `npm run format:check` | Check formatting with Prettier (`prettier --check .`)               |

---

## Testing & Quality Verification

All checks below were run locally against the repository:

- **Automated Test Suite (`npm test` via Vitest)**: **11 test files / 71 tests passed**:
  - `tests/unit/core.test.ts` (**9 tests**): US AQI & European AQI boundaries, rules-engine sensitivity adjustments (`child` profile shifting AQI 120 from `caution` to `avoid`), best/worst 2-hour window selection, ventilation advice, commute ranking, REI calculation, and strict `zod` coordinate/payload validation.
  - `tests/unit/security-and-fallback.test.ts` (**5 tests**): `localStorage` corrupt-JSON recovery, export & clear; `InMemoryRateLimiter` sliding-window enforcement & recovery; prompt control-character stripping & `<UNTRUSTED_...>` delimiter isolation; Gemini fallback returning `isFallback: true` when `GEMINI_API_KEY` is unset; and `medicalNotice` inclusion on health queries.
  - `tests/unit/security-hardening.test.ts` (**11 tests**): delimiter breakout tag neutralization (`<UNTRUSTED_*>`, `<VERIFIED_*>`) while preserving comparisons (`AQI < 50`), HTTP 413 payload caps on `/api/chat` (16 KB) & `/api/plan` (32 KB), HTTP 400 malformed/empty JSON handling, HTTP 429 rate limiting with `Retry-After`, `.strict()` schema rejection, no-tools/no-system-prompt-echo checks, and `next.config.ts` security headers.
  - `tests/unit/chat-assistant.test.tsx` (**5 tests**): distinct Gemini payloads/responses, 6-turn history cap, distinct fallback reason messages (`missing_key`, `403`, `404`, `429`, `timeout`, `schema_error`), conversational `"hi"` greeting & intent-based fallback, and prompt-injection isolation.
  - `tests/unit/data-confidence.test.tsx` (**4 tests**): `compareSources` (`agree`, `differ`, `model-only`, stale/distant/unit-mismatch), cautious rules-engine behavior only when station reads higher, `/api/station`, `DataConfidenceCard` + `vitest-axe`, and `ChatAssistantView` station context.
  - `tests/unit/coverage-gaps.test.ts` (**15 tests**): `DailyPlannerView` cache/regenerate/error, `IndoorToolkitView` filters, `CommuteView` render, `DashboardView` error/retry, `ProfileModal` persistence, Open-Meteo 503/timeout, `/api/geocode` & `/api/station` 502, null AQI & corrupt profile fallback, `roundCoord` precision, storage scales/theme/export/clear, and `/api/plan` 413/400 body limits.
  - `tests/api/routes.test.ts` (**4 tests**): `/api/geocode`, `/api/aqi`, `/api/plan`, and `/api/chat` route handler validation, coordinate rounding, and fallback behavior under mocked upstream/failure scenarios.
  - `tests/components/views.test.tsx` (**5 tests**): `DashboardView` rendering + `vitest-axe`, `CitySearch` ARIA combobox keyboard navigation (`ArrowDown`, `Enter`), `HabitTrackerView` toggle persistence + `vitest-axe`, and `ChatAssistantView` API error handling & successful assistant responses + `vitest-axe`.
  - `tests/components/map.test.tsx` (**5 tests**, mocking `leaflet` in `jsdom`): `AirQualityMap` accessible `role="region"` & `aria-live` summary, marker `DivIcon` AQI number + category text, out-of-range coordinate rejection, `/api/aqi` error state, clean `map.remove()` unmount/remount, and `vitest-axe` zero violations.
  - `tests/components/logo.test.tsx` (**4 tests**): `Logo` standalone `role="img"`, `decorative` `aria-hidden`, `full` variant, and `vitest-axe` on `AboutPage`.
  - `tests/components/a11y-routes.test.tsx` (**4 tests**): `vitest-axe` across `DailyPlannerView`, `IndoorToolkitView`, `CommuteView`, and `AppShell` + `ProfileModal` Esc focus return.
- **TypeScript (`npm run typecheck`)**: `tsc --noEmit` passes with **0 errors** (`strict: true`, `noUncheckedIndexedAccess: true`).
- **Lint (`npm run lint`)**: `eslint .` passes with **0 errors and 0 warnings**.
- **CI Workflow**: `.github/workflows/ci.yml` runs `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` on `push` and `pull_request` (Node 20, no secrets required).

---

## Evaluation Criteria Map

| Criterion                       | Key Files & Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                |
| :------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Code Quality**                | Strict TypeScript (`tsconfig.json`), zero-`any` ESLint rule (`eslint.config.mjs`), pure deterministic rules (`lib/rules-engine.ts`), single-source AQI definitions (`lib/aqi.ts`), shared route helpers (`lib/api-helpers.ts`), audit ([`docs/agents/audit-code-quality.md`](docs/agents/audit-code-quality.md)).                                                                                                                                   |
| **Security**                    | Server-only AI/station clients (`lib/gemini.ts`, `lib/openaq.ts`), `.strict()` `zod` schemas (`lib/validation.ts`), byte-capped JSON parsing (`app/api/plan/route.ts` 32 KB, `app/api/chat/route.ts` 16 KB), per-IP rate limiting (`lib/rate-limit.ts`), prompt-injection delimiters (`lib/prompts.ts`), CSP & security headers (`next.config.ts`), audit ([`docs/agents/audit-security.md`](docs/agents/audit-security.md)).                       |
| **Efficiency**                  | Parallel Air Quality + Weather fetches (`Promise.all` in `lib/openmeteo.ts`) + parallel `/api/aqi` & `/api/station`, 15-min/60-min TTL caches & in-flight deduplication, debounced city search (`CitySearch.tsx`), `next/dynamic` `ssr: false` map (`AirQualityMap.tsx`), system fonts, audit ([`docs/agents/audit-efficiency.md`](docs/agents/audit-efficiency.md)).                                                                               |
| **Testing**                     | 11 test files / 71 tests across `tests/unit/`, `tests/api/`, and `tests/components/`, plus coverage reporting (`@vitest/coverage-v8`, 88.74% lines / 95.58% functions in `lib/`), audit ([`docs/agents/audit-testing.md`](docs/agents/audit-testing.md)) and live-path verification ([`docs/agents/live-verification.md`](docs/agents/live-verification.md)).                                                                                       |
| **Accessibility**               | WCAG 2.2 AA target: semantic landmarks, unique per-route `<title>`, skip link, ARIA 1.2 combobox (`CitySearch.tsx`), focus-trapped Esc-closable modal (`components/ui/index.tsx`), non-color patterns + icons on suitability badges, accessible chart data table (`HourlyChart.tsx`), `vitest-axe` across all routes (`tests/components/a11y-routes.test.tsx`), audit ([`docs/agents/audit-accessibility.md`](docs/agents/audit-accessibility.md)). |
| **Problem Statement Alignment** | Full Challenge 6 traceability (`docs/agents/audit-alignment.md`): winter smog inversion context, household sensitivity thresholds, indoor air toolkit, ranked commute alternatives, OpenAQ Data Confidence, and transparent REI explanation. Summary: [`docs/agents/audit-summary.md`](docs/agents/audit-summary.md).                                                                                                                               |

---

## Known Limitations

- **Modelled Air-Quality Data**: Open-Meteo air-quality readings use **CAMS atmospheric model outputs**, not street-level ground station sensors.
- **In-Memory Rate Limiting**: `InMemoryRateLimiter` (`lib/rate-limit.ts`) tracks requests per server instance; multi-instance production deployments should swap in a shared store (e.g., Redis/Upstash).
- **Client-Only Persistence**: Profile, recent cities, and habit streaks are stored in browser `localStorage` only; clearing browser data or switching devices resets state (JSON export is provided in `/tracker`).
- **Not Medical Advice**: BreatheWise is an informational planning assistant and does not replace clinical or medical guidance.
- **Map Tile Privacy & Usage**: The dashboard map (`leaflet@2.0.0-beta.5`) loads raster tiles directly from `https://tile.openstreetmap.org` (allowed via `img-src` in `next.config.ts` CSP). Your browser's IP address is visible to the OpenStreetMap tile server; production-scale deployments should use a tile provider with an SLA.
- **OpenAQ Data Confidence Heuristics (`lib/source-comparison.ts`)**: Ground-station comparisons use heuristic thresholds (`MAX_STATION_DISTANCE_KM = 25`, `MAX_STATION_AGE_HOURS = 3`, `AGREE_ABS_DIFF_UGM3 = 10`, `AGREE_REL_DIFF_PCT = 25`), not scientific calibration standards. Coordinates sent to OpenAQ v3 (`/api/station`) are rounded to 2 decimal places server-side.

---

## Deployment (Vercel)

### 1. Push to Public GitHub Repository

Push the project to your public GitHub repository:

```bash
git checkout -b main
git add -A
git status --short
git commit -m "feat: complete BreatheWise production release"
git push -u origin main
```

_(The repository contains no committed secrets; `node_modules` and `.next` are gitignored and repo size is ~2 MB)._

### 2. Import into Vercel

1. Log in to [vercel.com](https://vercel.com) and click **"Add New..." → "Project"**.
2. Select your imported GitHub repository.
3. Verify project build settings (auto-detected):
   - **Framework Preset**: `Next.js`
   - **Root Directory**: `./`
   - **Build Command**: `npm run build`
   - **Output Directory**: `.next`
   - **Node.js Version**: `20.x` or newer (specified in `package.json` `"engines"`)

### 3. Environment Variables (Names Only)

Add these in **Project Settings → Environment Variables** for **Production** and **Preview**:

| Variable Name    | Required / Optional | Description                                                                                                        |
| :--------------- | :------------------ | :----------------------------------------------------------------------------------------------------------------- |
| `GEMINI_API_KEY` | **Optional**        | Google Gemini API key. If omitted, the app operates in 100% functional verified rule-based guidance fallback mode. |
| `GEMINI_MODEL`   | **Optional**        | Gemini model identifier (default: `gemini-2.5-flash`).                                                             |
| `GROK_API_KEY`   | **Optional**        | Secondary AI provider key (xAI / OpenAI-compatible fallback).                                                      |
| `GROK_BASE_URL`  | **Optional**        | Base URL for secondary AI provider (default: `https://api.x.ai/v1`).                                               |
| `GROK_MODEL`     | **Optional**        | Secondary model identifier (default: `grok-3-mini`).                                                               |
| `OPENAQ_API_KEY` | **Optional**        | OpenAQ v3 API key for ground-station comparison. Degrades gracefully to model-only mode if omitted.                |

_Never commit actual secret values to git or set them as `NEXT_PUBLIC_*` variables._

### 4. How to Redeploy & Roll Back

- **Redeploy**: In the Vercel dashboard, open your project → **Deployments** → click the `...` menu on the latest deployment → **"Redeploy"** (toggle "Use existing Build Cache" off if dependencies changed).
- **Roll Back**: Open **Deployments** → select any earlier successful deployment → click `...` → **"Promote to Production"**. Vercel immediately switches traffic with zero downtime.

### 5. How to Rotate a Leaked Key

If an API key is accidentally exposed:

1. Immediately revoke and regenerate the key at the provider console ([Google AI Studio](https://aistudio.google.com/) or [OpenAQ Console](https://openaq.org/)).
2. Go to **Vercel Project Settings → Environment Variables** → edit the variable value with the new key.
3. Trigger a **Redeploy** so all serverless instances pick up the new secret.

### 6. Post-Deployment Smoke-Test Checklist

After deploying to `https://breathewise-vert.vercel.app/`:

- [ ] **Pages (HTTP 200)**: Load `/`, `/planner`, `/toolkit`, `/commute`, `/assistant`, `/tracker`, `/about`.
- [ ] **Security Headers**: Check via `curl -I https://breathewise-vert.vercel.app/` that `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, and `Permissions-Policy` are present.
- [ ] **Geocoding API**: Query `GET /api/geocode?q=Delhi` and verify an array of city matches is returned.
- [ ] **AQI API**: Query `GET /api/aqi?lat=28.61&lon=77.23` and confirm `isDemo: false` and a recent `dataAsOf` timestamp.
- [ ] **AI Assistant**: Post a question to `/api/chat`. If `GEMINI_API_KEY` is configured, verify `isFallback: false`; if not configured, verify the rule-based fallback badge displays cleanly.
- [ ] **Input Validation & Safety**: Verify that `GET /api/aqi?lat=invalid` returns HTTP 400 with a clean error message and no stack traces.
- [ ] **Rate Limiting**: Sending rapid repeated requests to `/api/chat` or `/api/plan` returns HTTP 429 with a `Retry-After` header.

---

## How This Was Built

BreatheWise was developed with structured, role-scoped engineering and review phases documented in `docs/agents/`:

- Sequential review phases covered code quality & bundle optimization ([`docs/agents/code-review.md`](docs/agents/code-review.md)), QA & automated test verification ([`docs/agents/qa-report.md`](docs/agents/qa-report.md)), and security & header auditing ([`docs/agents/security-review.md`](docs/agents/security-review.md)).
- Follow-up verification, dependency/security hardening, repository hygiene/CI setup, live-path verification ([`docs/agents/live-verification.md`](docs/agents/live-verification.md)), and documentation polishing were run as scoped tasks with explicit file ownership.
