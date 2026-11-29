# Accessibility Audit Report (WCAG 2.2 AA) — BreatheWise

**Auditor:** Agent 5 (`audit-a11y`)  
**Standard:** WCAG 2.2 Level AA  
**Scope:** `app/**`, `components/**`, `app/globals.css`, and automated `vitest-axe` suites (`tests/components/a11y-routes.test.tsx`, `tests/components/views.test.tsx`, `tests/components/map.test.tsx`, `tests/unit/data-confidence.test.tsx`).

---

## 1. WCAG 2.2 AA Checklist (15 Items)

| #   | Criterion / Check                                                   | Status           | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --- | ------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Semantic landmarks (`header`, `nav`, `main`, `footer`)              | **PASS**         | `components/layout/AppShell.tsx:47-194` renders `<aside aria-label="Primary navigation">`, `<header>`, `<main id="main-content">`, `<footer>` (`md:block`), and mobile `<nav aria-label="Mobile navigation">`. _(Minor note: desktop `<nav>` at line 56 inside `<aside>` lacks its own `aria-label`.)_                                                                                                                                                                                                                                          |
| 2   | Single `<h1>` per page & logical heading order                      | **PASS**         | Each of the 7 routes renders exactly one `<h1>` (`DashboardView.tsx:39`, `DailyPlannerView.tsx:111`, `IndoorToolkitView.tsx:27`, `CommuteView.tsx:14`, `ChatAssistantView.tsx:115`, `HabitTrackerView.tsx:91`, `app/about/page.tsx:12`) followed by `<h2>`/`<h3>` sections without skipped levels.                                                                                                                                                                                                                                              |
| 3   | Skip link to main content                                           | **PASS**         | `components/layout/AppShell.tsx:39-44` provides `<a href="#main-content" className="sr-only focus:not-sr-only ...">Skip to main content</a>` targeting `<main id="main-content">` (`AppShell.tsx:151-152`); verified in `tests/components/a11y-routes.test.tsx`.                                                                                                                                                                                                                                                                                |
| 4   | Keyboard reachability & visible `:focus-visible`                    | **PASS**         | `app/globals.css:64-67` sets `*:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }` (`#0f766e` light, `#2dd4bf` dark). Interactive elements use native `<button>`, `<a>`, `<input>`, `<select>` or `tabIndex={0}` on map region (`AirQualityMap.tsx:176`).                                                                                                                                                                                                                                                            |
| 5   | Combobox pattern (`CitySearch`)                                     | **PASS**         | `components/dashboard/CitySearch.tsx:119-177` implements `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`, `role="listbox"`, `role="option"`, `aria-selected`, and `ArrowDown`/`ArrowUp`/`Enter`/`Escape` keyboard handling; tested in `tests/components/views.test.tsx:56-92`.                                                                                                                                                                                                         |
| 6   | Navigation / Tabs & Dialog patterns (focus trap, Esc, focus return) | **PASS**         | `AppShell.tsx:64,183` uses `<Link aria-current={active ? 'page' : undefined}>` for route navigation. `Modal` (`components/ui/index.tsx:149-229`) implements `role="dialog"`, `aria-modal="true"`, `aria-labelledby="modal-title"`, `Tab`/`Shift+Tab` focus trap, `Escape` dismissal, and `prevFocused?.focus()` restoration; tested in `tests/components/a11y-routes.test.tsx`.                                                                                                                                                                 |
| 7   | Labels for all inputs & controls                                    | **PASS**         | `CitySearch.tsx:112`, `ChatAssistantView.tsx:222` (`sr-only` `<label htmlFor>`), `ProfileModal.tsx:61,82,104,124,154,171,190,201`, `IndoorToolkitView.tsx:59,75`, `HabitTrackerView.tsx:138`, `AirQualityMap.tsx:248,263`, and `aria-label` on icon-only buttons (`AppShell.tsx:131,139`, `AirQualityMap.tsx:184,192`, `DataConfidenceCard.tsx:90`, `Modal` close button `components/ui/index.tsx:221`).                                                                                                                                        |
| 8   | `aria-live` for async results, chat, and map                        | **PASS**         | `AlertBanner` (`components/ui/index.tsx:128-129`) uses `role="alert"`/`role="status"` + `aria-live="polite"`; `CitySearch.tsx:187` (`geoStatus` `role="status" aria-live="polite"`); `DataConfidenceCard.tsx:69` (`aria-live="polite"`); `AirQualityMap.tsx:207,279` (`aria-live="polite"` summary, `role="alert"` errors); `ChatAssistantView.tsx:152-154` (`role="log" aria-live="polite"`). _(Minor note: `DailyPlannerView` async plan load has no dedicated `aria-live` announcement on success, only on error.)_                          |
| 9   | Accessible chart table alternative                                  | **PASS**         | `components/dashboard/HourlyChart.tsx:27-35,107-140` provides a `View accessible table` / `Hide data table` toggle (`aria-expanded={showTable}`) rendering a semantic `<table>` with `<thead>` (`Hour`, `US AQI`/`EU AQI`, `Suitability`, `Wind`, `Temp`) and `<tbody>`.                                                                                                                                                                                                                                                                        |
| 10  | No information conveyed by color alone                              | **PASS**         | `SuitabilityBadge` (`components/ui/index.tsx:68-97`) pairs color with Lucide icons (`CheckCircle2`, `AlertTriangle`, `ShieldAlert`), text labels, and `.pattern-caution` / `.pattern-avoid` CSS patterns (`app/globals.css:48-61`). `HourlyChart.tsx:45-54` uses height, SVG `<pattern>` fills (`pat-caution`, `pat-avoid`), and `<title>` tooltips. `AirQualityMap.tsx:48-55` marker renders `style.symbol`, numeric AQI, and `style.label`.                                                                                                   |
| 11  | Contrast >= 4.5:1 (text) & >= 3:1 (UI) in light & dark themes       | **PASS**         | Computed exact WCAG relative-luminance ratios from `app/globals.css` tokens (see Section 2). All light-theme text pairs are 5.23:1–17.85:1; all dark-theme text pairs are 5.09:1–18.00:1.                                                                                                                                                                                                                                                                                                                                                       |
| 12  | Touch targets >= 44px (WCAG 2.5.8 / 2.5.5)                          | **PARTIAL**      | Primary nav links (`AppShell.tsx:66` `min-h-[44px]`, `:185` `min-h-[56px]`), `Button size="md"` (`components/ui/index.tsx:28` `min-h-[44px]`), all form inputs/selects/checkboxes (`min-h-[44px]`/`48px`), and map zoom buttons (`AirQualityMap.tsx:186,194` `h-11 w-11` = 44px) meet 44px. However, `Button size="sm"` (`min-h-[40px]`), planner/chat chips (`min-h-[38px]`), AQI scale toggle (`min-h-[36px]`), and recent-city chips (`CitySearch.tsx:200` `min-h-[32px]`) are under 44px (all still exceed WCAG 2.2 SC 2.5.8 24px minimum). |
| 13  | `prefers-reduced-motion` respected                                  | **PASS**         | `app/globals.css:69-78` disables animations/transitions/smooth scroll under `@media (prefers-reduced-motion: reduce)`, and `AirQualityMap.tsx:116-123` checks `window.matchMedia('(prefers-reduced-motion: reduce)').matches` before animating `map.setView`.                                                                                                                                                                                                                                                                                   |
| 14  | `<html lang="en">`                                                  | **PASS**         | `app/layout.tsx:18` sets `<html lang="en" suppressHydrationWarning>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 15  | Unique `<title>` metadata per route                                 | **PASS (Fixed)** | Previously only `app/layout.tsx` exported `metadata.title`. Added `title: { default, template: '%s — BreatheWise' }` in `app/layout.tsx` and unique `export const metadata: Metadata` titles in all 7 route `page.tsx` files (`app/page.tsx`, `app/planner/page.tsx`, `app/toolkit/page.tsx`, `app/commute/page.tsx`, `app/assistant/page.tsx`, `app/tracker/page.tsx`, `app/about/page.tsx`).                                                                                                                                                  |

---

## 2. Exact WCAG Contrast Ratios (`app/globals.css` Tokens)

Computed using the WCAG 2.2 relative-luminance formula $L = 0.2126 R + 0.7152 G + 0.0722 B$ and contrast ratio $(L_1 + 0.05) / (L_2 + 0.05)$:

### Light Theme (`:root`)

| Foreground                 | Background                  | Ratio       | WCAG AA (4.5:1 text / 3:1 UI) |
| -------------------------- | --------------------------- | ----------- | ----------------------------- |
| `--text` (`#0f172a`)       | `--bg` (`#f8fafc`)          | **17.06:1** | PASS                          |
| `--text` (`#0f172a`)       | `--surface` (`#ffffff`)     | **17.85:1** | PASS                          |
| `--text-muted` (`#475569`) | `--bg` (`#f8fafc`)          | **7.24:1**  | PASS                          |
| `--text-muted` (`#475569`) | `--surface` (`#ffffff`)     | **7.58:1**  | PASS                          |
| `--accent` (`#0f766e`)     | `--surface` (`#ffffff`)     | **5.47:1**  | PASS                          |
| `--accent` (`#0f766e`)     | `--bg` (`#f8fafc`)          | **5.23:1**  | PASS                          |
| `--accent` (`#0f766e`)     | `--accent-soft` (`#f0fdfa`) | **5.25:1**  | PASS                          |
| White (`#ffffff`)          | `--accent` (`#0f766e`)      | **5.47:1**  | PASS                          |

### Dark Theme (`.dark`)

| Foreground                 | Background                  | Ratio       | WCAG AA (4.5:1 text / 3:1 UI) |
| -------------------------- | --------------------------- | ----------- | ----------------------------- |
| `--text` (`#f8fafc`)       | `--bg` (`#0b1120`)          | **18.00:1** | PASS                          |
| `--text` (`#f8fafc`)       | `--surface` (`#111827`)     | **16.96:1** | PASS                          |
| `--text-muted` (`#cbd5e1`) | `--bg` (`#0b1120`)          | **12.68:1** | PASS                          |
| `--text-muted` (`#cbd5e1`) | `--surface` (`#111827`)     | **11.95:1** | PASS                          |
| `--accent` (`#2dd4bf`)     | `--bg` (`#0b1120`)          | **10.12:1** | PASS                          |
| `--accent` (`#2dd4bf`)     | `--surface` (`#111827`)     | **9.53:1**  | PASS                          |
| `--accent` (`#2dd4bf`)     | `--accent-soft` (`#134e4a`) | **5.09:1**  | PASS                          |
| `slate-950` (`#020617`)    | `--accent` (`#2dd4bf`)      | **10.84:1** | PASS                          |
| `--bg` (`#0b1120`)         | `--accent` (`#2dd4bf`)      | **10.12:1** | PASS                          |

---

## 3. Fixes & New Tests Added

1. **Per-route `<title>` metadata (`app/layout.tsx` & `app/**/page.tsx`)**:
   - Updated `app/layout.tsx` with `title: { default: 'BreatheWise — Urban Air Quality Assistant', template: '%s — BreatheWise' }`.
   - Added unique `export const metadata: Metadata` titles to `app/page.tsx`, `app/planner/page.tsx`, `app/toolkit/page.tsx`, `app/commute/page.tsx`, `app/assistant/page.tsx`, `app/tracker/page.tsx`, and `app/about/page.tsx`.
2. **Route & Shell `vitest-axe` test suite (`tests/components/a11y-routes.test.tsx`)**:
   - Added automated `axe` checks for `DailyPlannerView`, `IndoorToolkitView`, `CommuteView`, and `AppShell` navigation (including skip-link target verification and `ProfileModal` `Escape` key dismissal + focus return).
   - Verified with `npx vitest run tests/components/a11y-routes.test.tsx` (4/4 passing) and `npm run typecheck` (0 errors).

---

## 4. Remaining Items (Low Priority / Non-Blocking)

1. **44px touch-target consistency on secondary controls**: Upgrade `Button size="sm"` (`min-h-[40px]`), `DailyPlannerView`/`ChatAssistantView` chips (`min-h-[38px]`), `DashboardView` AQI scale toggle (`min-h-[36px]`), and `CitySearch` recent-city chips (`min-h-[32px]`) to `min-h-[44px]` if targeting WCAG 2.2 AAA Target Size Enhanced (2.5.5).
2. **Desktop `<nav>` landmark label**: Add `aria-label="Desktop navigation"` to the `<nav>` inside `<aside aria-label="Primary navigation">` in `components/layout/AppShell.tsx:56` so both `<nav>` landmarks have distinct accessible names.
3. **`DailyPlannerView` async status announcement**: Add a polite `aria-live="polite"` status message when a new daily plan finishes generating.
4. **Weekly habit chart table alternative**: `HabitTrackerView.tsx:174` has an SVG bar chart with `aria-label` and `<title>` per bar, but unlike `HourlyChart.tsx`, it does not yet include an expandable HTML data table.

---

## 5. Readiness Estimate

**Estimated Accessibility Readiness: 94 / 100**

> **Disclaimer:** This estimate is based on static code inspection, exact analytical WCAG 2.2 contrast calculations from `app/globals.css` tokens, and automated `vitest-axe` checks in jsdom (`tests/components/a11y-routes.test.tsx`, `tests/components/views.test.tsx`, `tests/components/map.test.tsx`, `tests/unit/data-confidence.test.tsx`). Because jsdom does not implement `HTMLCanvasElement.getContext`, `axe-core` skips canvas-based ligature/computed contrast checks in unit tests, and manual screen-reader testing (NVDA/JAWS/VoiceOver) was not performed in this audit.
