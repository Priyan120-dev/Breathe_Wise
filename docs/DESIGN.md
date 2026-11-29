# BreatheWise UI/UX & Accessibility Design System

## 1. Visual Philosophy

Calm, high-trust **health-tech** aesthetic:

- **Neutral surfaces**: Soft off-white (`#F8FAFC`) in light mode, deep slate (`#0B1120`) in dark mode, with crisp card borders (`#E2E8F0` / `#1E293B`) and minimal shadows.
- **Single Primary Accent**: Deep Teal (`#0F766E` light / `#2DD4BF` dark) for interactive controls, active navigation, and focus rings.
- **Semantic AQI Scale (used sparingly, NEVER color alone)**:
  - **Good** (`0–50` US AQI): Emerald (`#047857` text / `#ECFDF5` bg) + `CheckCircle2` icon + solid pattern.
  - **Moderate / Caution** (`51–150` US AQI): Amber (`#B45309` text / `#FFFBEB` bg) + `AlertTriangle` icon + diagonal stripe pattern.
  - **Avoid / Unhealthy+** (`151+` US AQI): Rose/Crimson (`#BE123C` text / `#FFF1F2` bg) + `ShieldAlert` icon + crosshatch/dot pattern.
- **Typography**: `Plus Jakarta Sans` (or `Inter`) + `JetBrains Mono` via `next/font/google` for tabular AQI numerals (`tabular-nums`).

## 2. Responsive Layout Architecture

- **Mobile (`360px`–`767px`)**: Sticky compact top header (Brand + City indicator + Theme toggle) + main content with bottom padding + fixed **Bottom Tab Bar** (5 primary tabs: Dashboard, Planner, Toolkit, Commute, Assistant; Tracker & About accessible from header/menu or secondary tab). All touch targets `>= 44x44px`.
- **Tablet (`768px`–`1023px`)** & **Desktop (`1024px`–`1440px+`)**: Left **Sidebar Navigation** (`240px` width) with all 7 routes + Profile trigger + Theme toggle, and max-width `1120px` main content area.

## 3. Component Inventory (`/components/ui`)

- `Button`: Variants (`primary`, `secondary`, `ghost`, `danger`), sizes (`sm`, `md` >= 44px touch target), loading state.
- `Card`: Semantic `<section>` or `<article>` container with `CardHeader`, `CardTitle`, `CardContent`.
- `SuitabilityBadge`: Renders `Good` / `Caution` / `Avoid` with text label, Lucide icon, and CSS pattern indicator.
- `Tabs`: Keyboard-navigable (`ArrowLeft`/`ArrowRight`, `Home`/`End`) ARIA tablist.
- `Modal`: Focus-trapped dialog with `Esc` close, backdrop click, `aria-modal="true"`, `aria-labelledby`.
- `Combobox`: Full ARIA 1.2 combobox (`role="combobox"`, `aria-expanded`, `aria-activedescendant`, `ArrowUp`/`ArrowDown`/`Enter`/`Escape`) for city autocomplete.
- `Skeleton`: Shimmer-free or `prefers-reduced-motion`-safe pulse placeholders.
- `Toast` / `AlertBanner`: `aria-live="polite"` status announcements and error banners with Retry button.

## 4. WCAG 2.2 AA Accessibility Checklist

1. **Landmarks & Headings**: `<header>`, `<nav>`, `<main id="main-content">`, `<footer>`; exactly one `<h1>` per page; logical `h2` -> `h3` hierarchy.
2. **Skip Link**: Visually hidden `"Skip to main content"` link visible on `:focus`.
3. **Color & Contrast**: Text contrast `>= 4.5:1` in both light and dark themes; AQI status always pairs color + icon + text + SVG/CSS pattern.
4. **Accessible Charts**: Hourly AQI SVG chart includes `role="img"`, descriptive `aria-label`, and a toggleable/sr-accessible **Hourly Data Table** so screen reader users can read every hour's AQI, suitability, and weather.
5. **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` disables transitions and animations.
6. **Language**: `<html lang="en">` set on root layout.
