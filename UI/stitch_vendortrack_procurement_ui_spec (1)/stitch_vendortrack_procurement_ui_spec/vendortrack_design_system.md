---
name: "VendorTrack Industrial Operations"
description: "Calm, high-density procurement operations design system for Indian manufacturing teams."
---

## Overview

VendorTrack is a B2B procurement operations system built for small and medium manufacturing teams in India. The visual language is **Corporate / Industrial Operations**: calm, high-contrast, structured, and biased toward immediate action ("what needs attention today?") rather than decorative analytics.

The interface relies on crisp hairline borders, cool steel-slate surfaces, and tabular numerals to keep dense tables and timelines effortless to scan. Purple gradients, neon glows, glassmorphism, and playful consumer aesthetics are strictly excluded.

## Colors

The palette anchors on a **Rich Industrial Teal-Blue** primary (`#0B5574`) and **Emerald Teal** secondary (`#0F766E`) over a crisp slate-blue operational canvas (`#EBF1F6`) and elevated white panels (`#FFFFFF`). Saturated semantic status hues—emerald green (`#15803D`) for on-time delivery, burnished amber (`#A16207`) for approaching due dates, and rich crimson (`#C81E1E`) for overdue risk—give every list, badge, and KPI tile immediate visual clarity without sacrificing B2B calm.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#A16207"
  on-warning: "#FFFFFF"
  warning-container: "#FEF0C7"
  on-warning-container: "#713F12"
  danger: "#C81E1E"
  on-danger: "#FFFFFF"
  danger-container: "#FDE8E8"
  on-danger-container: "#7F1D1D"
  light:
    primary: "#0B5574"
    on-primary: "#FFFFFF"
    primary-container: "#D6EEF8"
    on-primary-container: "#063347"
    secondary: "#0F766E"
    on-secondary: "#FFFFFF"
    secondary-container: "#D8F3EE"
    on-secondary-container: "#0A4641"
    background: "#EBF1F6"
    on-background: "#16202C"
    surface: "#FFFFFF"
    on-surface: "#16202C"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F6FA"
    surface-container: "#E2EBF3"
    surface-container-high: "#D5E2EE"
    on-surface-variant: "#4B5A6B"
    outline: "#4B5A6B"
    outline-variant: "#C7D5E3"
```

## Typography

**IBM Plex Sans** drives all UI labels, headings, and dense table cells with neutral, engineered legibility. **IBM Plex Mono** is reserved for PO numbers, part codes, and tabular numeric identifiers. All quantities, dates (`DD MMM YYYY`), and percentages use `tabular-nums`.

Icons: Lucide

```yaml
typography:
  headline-lg:
    fontFamily: "IBM Plex Sans"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "IBM Plex Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "IBM Plex Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "IBM Plex Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "IBM Plex Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "IBM Plex Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The desktop-first application shell uses a persistent `240px` left sidebar and a `56px` top utility header framing a fluid main workspace (`16px`–`24px` page padding, `16px`–`24px` section gaps). All spacing derives from a strict `4px` base grid.

- **Desktop (>=1024px):** Persistent collapsible sidebar, multi-column operational dashboard, full-width data tables.
- **Tablet (768px–1023px):** Collapsed icon rail or slide-over sidebar, stacked 2-column sections, horizontally scrollable tables.
- **Mobile (<768px):** Drawer navigation, single-column stacked cards/tables for checking today's follow-ups and overdue alerts.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
```

## Elevation & Depth

Hierarchy is communicated through **low-contrast hairline borders** (`#D7DEE7`) and subtle tonal surface steps (`#F4F6F8` canvas -> `#FFFFFF` panels -> `#F8FAFC` table headers) rather than drop shadows. Only transient overlays (dropdown menus, modals, popovers) use a single subtle shadow level. Glassmorphism, backdrop blurs, and stacked glow shadows are forbidden.

## Shapes

Restrained, utilitarian corner radii keep controls crisp and structured. Primary buttons and inputs use `6px`–`8px` radii. Oversized pill buttons (`rounded-full`) are prohibited for primary actions; `rounded-full` is reserved strictly for compact status indicators or user avatars.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 10px
  full: 9999px
```

## Motion & Micro-interaction

Motion is restrained to three functional transitions: sidebar collapse/drawer easing, toast slide-in feedback after saves, and subtle row hover/filter highlight fades. No confetti, continuous ambient animations, or chart bling.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Direct, operations-native, calm ("Overdue", "Due this week", "Awaiting confirmation"). No playful slang, no exclamation spam, and zero emoji in navigation, KPIs, or status badges.
- **Capitalisation:** Sentence case for all headings, navigation items, buttons, and table headers ("Purchase orders", "New purchase order", "Record delivery").
- **Action Labels:** Verb-first, naming the outcome ("Add supplier", "Revise date", "Mark completed").
- **Dates & Numbers:** Dates formatted `DD MMM YYYY` in IST; quantities, percentages, and IDs aligned with `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`

## Do's and Don'ts

- **Do** make overdue POs, overdue follow-ups, and Critical priority unmistakable within 1–2 seconds using both label text and danger color tokens.
- **Do** prefer bordered tables and compact clickable KPI tiles over decorative card grids.
- **Don't** use purple/indigo gradients, neon glows, glassmorphism, or marketing hero banners inside the authenticated app.
- **Don't** use emoji anywhere in the UI.
- **Don't** invent Phase 2/3 features (WhatsApp chat UI, AI assistant, Excel import wizards, PDF report studios).
