# BreatheWise Brand & Logo Guidelines

## Concept: "The Exposure Dial"

BreatheWise pairs deterministic air-quality rules with calm, grounded AI guidance. Its mark—**The Exposure Dial**—reflects that philosophy without relying on air-quality clichés:

- A ~270° gauge arc built from **five rounded segments** whose lengths gradually shorten and gaps gradually widen, evoking a measured exposure scale without using traffic-light red/yellow/green colors.
- The open end of the arc continues smoothly into a **single calm breath curve** that comes to rest at a **solid center dot**, representing a household breathing cleaner air.
- Created entirely from scratch using pure SVG primitives (`path`, `circle`, `rect`) for the BreatheWise project.

## Color Tokens (from `app/globals.css`)

- **Light Theme Primary Accent**: `#0f766e` (`--accent`) on `#f8fafc` (`--bg`) / `#ffffff` (`--surface`) — contrast ratio > 5:1.
- **Dark Theme Primary Accent**: `#2dd4bf` (`--accent`) on `#0b1120` (`--bg`, deep navy) / `#111827` (`--surface`) — contrast ratio > 9:1.
- **Single-Color Adaptive Mark**: Uses `currentColor` via `text-[var(--accent)]` so the mark adapts automatically to light and dark modes.
- **Favicon (`app/icon.svg`)**: Bright teal `#2dd4bf` mark on a `#0b1120` rounded-square (`rx="14"`) background.

## Sizing & Clear Space

- **Minimum Mark Size**: `16 × 16 px` (`variant="mark"`).
- **Minimum Full Lockup Size**: `24 px` mark height (`variant="full"`).
- **Clear Space**: Maintain at least `0.25×` the mark width around all sides of the logo.
- **Wordmark**: Always rendered as live text (`BreatheWise`) using the app's system sans font stack—never converted to static outlines or embedded fonts.
