# BreatheWise Architecture

## 1. Product Scope & Core Concept

BreatheWise is an urban air quality assistant built for **PromptWars Challenge 6: Urban Air Quality Assistant**. It helps families and communities navigate severe winter smog and urban air pollution through:

- **Deterministic Rules Engine**: Converts hourly air-quality + weather forecasts and a household profile into per-hour outdoor suitability (`Good` / `Caution` / `Avoid`), best/worst outdoor windows, ventilation advice windows, and ranked commute/activity actions.
- **Grounded AI Explanation Layer (Gemini, server-side)**: Receives ONLY structured JSON context (verified readings, timestamps, source, household profile, rules-engine output) and returns zod-validated JSON. Personalizes wording, explains why, and answers chat questions without fabricating readings, forecasts, or unverified impact numbers.
- **Relative Exposure Index (REI)**: Computes `sum over hours of (minutes outdoors / 60 * category weight)` with weights `Good=1, Moderate=2, Unhealthy-for-sensitive=3, Unhealthy=4, Very unhealthy=5, Hazardous=6` based on US AQI categories. Compares "Your usual day" vs "Suggested day" as an indicative relative estimate.
- **Resilient Fallbacks**:
  - If `GEMINI_API_KEY` is missing or Gemini fails/times out, AI features fall back to deterministic rule-engine templates badged `"Rule-based guidance (AI unavailable)"`.
  - If Open-Meteo fails, the app offers a clearly badged `"Demo data (not live)"` sample winter-smog dataset for a representative city, never presented as live data.

## 2. System Data Flow

```mermaid
flowchart LR
  User["Browser Client (React / Next.js)"] -->|City search| GeoAPI["/api/geocode"]
  User -->|Lat/Lon rounded to 2dp| AqiAPI["/api/aqi"]
  User -->|Profile + AQI context| PlanAPI["/api/plan"]
  User -->|Chat turn + verified context| ChatAPI["/api/chat"]

  GeoAPI -->|GET| OMGeo["Open-Meteo Geocoding"]
  AqiAPI -->|Parallel GET| OMAQ["Open-Meteo Air Quality (CAMS)"]
  AqiAPI -->|Parallel GET| OMWx["Open-Meteo Weather Forecast"]

  AqiAPI -->|Normalized + Rules Engine| User
  PlanAPI -->|Rules Engine + Prompt Builder| Gemini["Gemini API (@google/genai)"]
  ChatAPI -->|Untrusted-delimited Prompt| Gemini
  Gemini -->|zod-validated JSON| PlanAPI
  Gemini -->|zod-validated JSON| ChatAPI
  PlanAPI -.->|On missing key / error| Fallback["Rule-Based Template Fallback"]
```

## 3. Folder Structure

```text
/app
  layout.tsx                 # Root layout, next/font, ThemeProvider, SkipLink, AppShell
  page.tsx                   # Main Dashboard (Location, Hero AQI, Pollutants, 48h Chart, Weather)
  planner/page.tsx           # AI Daily Planner (Hourly timeline, REI comparison, preference chips)
  toolkit/page.tsx           # Indoor Air Toolkit (Context-aware ventilation + reviewed static guides)
  commute/page.tsx           # Smart Commute & Sustainable Choices (Ranked alternatives + trade-offs)
  assistant/page.tsx         # AI Lifestyle Assistant (Chat with injection defense & medical disclaimer)
  tracker/page.tsx           # Impact & Habit Tracker (Daily checklist, streaks, weekly chart, export/clear)
  about/page.tsx             # About, Data Sources, Methodology, Privacy, Health Disclaimer
  api/
    geocode/route.ts         # GET ?q=... -> Open-Meteo Geocoding (cached, validated)
    aqi/route.ts             # GET ?lat=...&lon=... -> Parallel AQ + Weather + Rules Engine
    station/route.ts         # GET ?lat=...&lon=... -> Optional OpenAQ v3 ground-station PM2.5 check
    plan/route.ts            # POST -> Rules Engine + Gemini personalized narration (rate-limited)
    chat/route.ts            # POST -> Grounded Q&A with prompt-injection defenses (rate-limited)
/components
  ui/                        # Reusable accessible primitives (Button, Card, Badge, Tabs, Modal, Skeleton, Toast, Combobox)
  brand/                     # Logo (Exposure Dial SVG brand mark)
  layout/                    # AppShell (Sidebar desktop, BottomNav mobile, Header, ThemeToggle, ProfileModal)
  providers/                 # BreatheWiseContext (location, profile, AQI, station confidence state)
  dashboard/                 # CitySearch, DashboardView, AirQualityMap, DataConfidenceCard, HourlyChart
  planner/                   # DailyPlannerView
  toolkit/                   # IndoorToolkitView
  commute/                   # CommuteView
  assistant/                 # ChatAssistantView
  tracker/                   # HabitTrackerView
/lib
  api-helpers.ts             # Shared jsonError and byte-capped readJsonBodyWithLimit helpers
  aqi.ts                     # Single source of truth for US AQI & European AQI categories, weights, patterns
  rules-engine.ts            # Pure deterministic rules engine (suitability, windows, ventilation, commute ranking)
  rei.ts                     # Transparent Relative Exposure Index (REI) calculator & assumptions
  validation.ts              # All zod schemas (API requests, Open-Meteo responses, Gemini JSON outputs)
  openmeteo.ts               # Open-Meteo client with AbortController timeout, GET retries, TTL cache, deduplication
  openaq.ts                  # Optional OpenAQ v3 client with AbortController timeout & TTL cache
  source-comparison.ts       # CAMS vs OpenAQ PM2.5 data-confidence comparison heuristics
  demo-data.ts               # Representative winter-smog demo dataset (clearly badged not live)
  gemini.ts                  # Server-side @google/genai client with timeout & fallback
  prompts.ts                 # Injection-resistant prompt builder with untrusted data delimiters
  rate-limit.ts              # Per-IP in-memory sliding-window rate limiter for AI routes
  storage.ts                 # Typed localStorage wrapper with schema versioning, try/catch, export/clear
/content
  indoor-toolkit.ts          # Reviewed, static, safety-vetted indoor air guidance (budget & concern filters)
  habits.ts                  # Default sustainable habit definitions
/types
  index.ts                   # Shared TypeScript interfaces (strict, no any)
/tests
  unit/                      # aqi, rules-engine, rei, validation, storage, rate-limit, prompts, gemini-fallback
  api/                       # Route handler tests with mocked upstream & failure scenarios
  components/                # Dashboard, Planner, Tracker, Assistant, Combobox keyboard & axe-core tests
```

## 4. Core Interfaces & Contracts

- **LocationPoint**: `{ name: string; country?: string; admin1?: string; latitude: number; longitude: number; timezone?: string }` (lat/lon rounded to 2 decimal places before server requests).
- **HouseholdProfile**:
  - `sensitivities`: `Array<'child' | 'older_adult' | 'respiratory' | 'pregnancy'>`
  - `commuteMode`: `'drive_solo' | 'transit' | 'walk' | 'cycle' | 'carpool' | 'wfh'`
  - `commuteHour`: `number` (0–23)
  - `schoolRunHour`: `number | null`
  - `homeType`: `'apartment' | 'house'`
  - `budget`: `'free' | 'low' | 'medium'`
  - `hasPurifier`: `boolean`
  - `hasMask`: `boolean`
- **SuitabilityLevel**: `'good' | 'caution' | 'avoid'` (always paired with label, icon, and visual pattern).
- **AqiPayload**: Current readings, 48h hourly combined AQ + weather series, `fetchedAt`, `dataAsOf`, `source` (`'open-meteo-cams'` | `'demo'`), `isDemo: boolean`, and `rulesOutput`.
- **PlanResponse**: `isFallback: boolean`, `badgeLabel: string`, `summary: string`, `slots: PlanSlot[]`, `reiComparison: ReiComparison`.
- **ChatResponse**: `isFallback: boolean`, `badgeLabel: string`, `reply: string`, `actionBullets: string[]`, `medicalNotice?: string`.
