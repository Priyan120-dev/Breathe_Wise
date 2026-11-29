# Security Review Report — BreatheWise

**Reviewer Role:** Dependency & Security Auditor (Agent B)  
**Date:** 2026-11-29  
**Scope:** Dependencies (`package.json`, `package-lock.json`), Route Handlers (`/app/api/*`), Validation (`/lib/validation.ts`), AI Prompts & Client (`/lib/prompts.ts`, `/lib/gemini.ts`), Rate Limiter (`/lib/rate-limit.ts`), Body-Size Caps (`/lib/api-helpers.ts`), Security Headers (`next.config.ts`), Client Storage (`/lib/storage.ts`).

## 1. Audit Findings & Controls Verified

| Control Area                  | Implementation                                                                                                                                                                                                                                                                                                                                                                                                 | Status   |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| **Secret Isolation**          | `GEMINI_API_KEY` and `GEMINI_MODEL` read only in server-side `/lib/gemini.ts`. Zero `NEXT_PUBLIC_` variables exist in code or `.env.example` (only a comment warning against `NEXT_PUBLIC_`). Server-only modules (`lib/gemini.ts`, `lib/openmeteo.ts`) are imported exclusively by `/app/api/*` route handlers, never by client components.                                                                   | **PASS** |
| **Input & Query Validation**  | All 4 route handlers validate inputs with strict `zod` schemas (`GeocodeQuerySchema`, `AqiQuerySchema`, `PlanRequestSchema`, `ChatRequestSchema`, `HouseholdProfileSchema`, `LocationPointSchema`, `ChatTurnSchema`) using `.strict()` to reject unknown fields and enforce coordinate/length bounds. AI outputs are also validated with `.strict()` (`GeminiPlanOutputSchema`, `GeminiChatOutputSchema`).     | **PASS** |
| **Body Size & Rate Limiting** | `/api/plan` (32 KB max) and `/api/chat` (16 KB max) enforce `readJsonBodyWithLimit` (HTTP 413 `PAYLOAD_TOO_LARGE` on `Content-Length` or UTF-8 byte length overflow; HTTP 400 `INVALID_JSON` on malformed/empty JSON) and per-IP sliding-window rate limiting (`InMemoryRateLimiter`: 20 req/min, HTTP 429 + `Retry-After`).                                                                                   | **PASS** |
| **Upstream Resilience**       | `openmeteo.ts` uses `AbortController` (8s timeout) and 1 retry with backoff for idempotent GETs only. `gemini.ts` enforces a 12s timeout and falls back to deterministic rules on any error or schema mismatch.                                                                                                                                                                                                | **PASS** |
| **Prompt Injection Defense**  | `prompts.ts` strips ASCII control characters (`sanitizeUntrustedText`), neutralizes delimiter breakout tags (`</?(?:UNTRUSTED\|VERIFIED)[^>]*>`) while preserving normal comparisons (`AQI < 50`), states explicit instruction hierarchy in server-only system prompts, and wraps user text/preferences/history in `<UNTRUSTED_USER_MESSAGE>`, `<UNTRUSTED_USER_PREFERENCES>`, and `<UNTRUSTED_HISTORY>` tags. | **PASS** |
| **XSS & Output Safety**       | Zero uses of `dangerouslySetInnerHTML`. Gemini output is parsed as JSON and validated by `GeminiPlanOutputSchema` / `GeminiChatOutputSchema` before rendering as plain React text nodes.                                                                                                                                                                                                                       | **PASS** |
| **HTTP Security Headers**     | `next.config.ts` sets `poweredByHeader: false`, `Content-Security-Policy` (no `unsafe-eval`, `frame-ancestors 'none'`, `object-src 'none'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), camera=(), microphone=(), interest-cohort=()`, and `X-Frame-Options: DENY`.                                                       | **PASS** |
| **Privacy**                   | No accounts, no DB, no analytics, no server-side logging of request bodies. Optional browser geolocation is rounded to 2 decimal places (~1.1 km) client-side and server-side.                                                                                                                                                                                                                                 | **PASS** |

## 2. Dependency Audit (Before & After)

### Before

- **`npm audit`**: 6 vulnerabilities (2 moderate, 2 high, 2 critical):
  - `zod <4.6.6` (high — `GHSA-mrhx-c7xc-m3w5`, memory exhaustion on oversized constrained collections; installed `3.25.76`).
  - `postcss <=8.5.22` nested inside `next@15.5.29` (high — `GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`).
  - `@vitest/mocker <=4.1.11` (moderate) and `tinypool <=2.1.1` (critical) inside devDependency `vitest@3.2.7`.
- **`npm audit --omit=dev`**: 3 vulnerabilities (1 moderate, 2 high) — `postcss` inside `next@15.5.29` and `zod@3.25.76`.

### Changes Applied

- Upgraded `zod` from `^3.25.0` (`3.25.76`, latest 3.x) to `^4.6.7` in `package.json` / `package-lock.json` after verifying `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` all pass without errors.
- Hardened `sanitizeUntrustedText` in `lib/prompts.ts` to strip `<UNTRUSTED_*>` / `<VERIFIED_*>` delimiter breakout tags.
- Added `tests/unit/security-hardening.test.ts` (10 regression tests covering delimiter breakout neutralization, 413 oversized body caps for `/api/chat` and `/api/plan`, 400 malformed/empty JSON, 429 rate limiting with `Retry-After`, `.strict()` schema rejection, and `next.config.ts` security headers).

### After

- **`npm audit --omit=dev`**: 2 vulnerabilities (1 moderate, 1 high) — `zod` advisory resolved; only `postcss <=8.5.22` nested inside `next@15.5.29` remains.
- **Remaining Advisories & Mitigations**:
  - **`postcss <=8.5.22` inside `next@15.5.29` (high)**: No non-breaking minor/patch upgrade exists (`15.5.29` is the latest Next.js 15 backport; fixing requires breaking major upgrade to `next@16.4.6`). **Mitigation**: BreatheWise uses CSS at build time only with zero user-supplied CSS or runtime PostCSS processing.
  - **`@vitest/mocker` / `tinypool` inside `vitest@3.2.7` (devDependency only)**: Excluded from production (`--omit=dev`); only runs during local/CI test execution.

## 3. Residual Notes for Production Deployment

- **HSTS**: Enable `Strict-Transport-Security` at the TLS termination layer (Vercel/CDN) in production.
- **Distributed Rate Limiting**: Replace `InMemoryRateLimiter` with a shared Redis/Upstash store if scaling across multiple serverless instances.
- **CSP `unsafe-inline`**: Retained only for Next.js inline hydration scripts (`unsafe-eval` is strictly omitted). Nonce-based CSP via Next.js middleware can be adopted if stricter script-src isolation is required.
- **Map Tile CSP & Privacy (`leaflet@2.0.0-beta.5`)**: Added `https://tile.openstreetmap.org` to `img-src` in `next.config.ts` (no wildcards). `AirQualityMap` validates map clicks and manual coordinates with `LocationPointSchema` (rounded to 2 decimal places), builds `DivIcon` HTML strictly from validated numeric/enum values, and `app/about/page.tsx` discloses that browser IP addresses are visible to `tile.openstreetmap.org`. `npm audit --omit=dev` confirmed `leaflet@2.0.0-beta.5` introduced 0 vulnerabilities.
