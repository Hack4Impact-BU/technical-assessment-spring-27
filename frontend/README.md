# 🚇 Chaos Meter: Live Boston Transit

**Live MBTA tracking for Bostonians who've accepted that "Green Line delays" is a personality trait.**

Chaos Meter is a single-page React app that visualizes real-time MBTA data: every train on a live map,
every service alert in a sortable table, charts and a per-line **Chaos Score**, plus a personal
"My Commute" board with live arrival countdowns.

Built for the Hack4Impact BU Impact Team Spring 2027 technical assessment.

## Features

| View | What it does |
|---|---|
| **Live Map** | React Leaflet map of Greater Boston. Real route lines from `/shapes`, vehicles colored by line and rotated by bearing, sliding smoothly between updates. Click a vehicle for its route, direction, destination, status, next stop and speed. |
| **Alerts** | Every active alert with severity badges, affected lines, and expandable details. Sort by severity, type, or recency. Turns into cards on phones. |
| **Analytics** | The **Chaos Meter**: a 0–100 gauge per line plus the most chaotic line right now. Bar charts of active vehicles per line and alerts by type. |
| **My Commute** | Save up to 6 stations (stored in `localStorage`) and watch live arrival countdowns. One-tap quick picks for BU stops. |

Also included:
- **"Is the Green Line down?"** banner, computed live from Green Line alerts.
- **Line filter chips (with live vehicle counts) + Clear/Reset + search**, shared across every view.
- **Refresh button + Live toggle.** Live mode streams vehicles over **Server-Sent Events** when an API key is present and falls back to polling every 15 s without one.
- **Light/dark theme** that follows your OS by default and remembers your choice.
- **Responsive**: phones get a native-style bottom tab bar, scrollable chips, and card layouts.
- **Accessible**: semantic HTML, `aria-*` labels, keyboard-focus styles, and `prefers-reduced-motion` support.
- **Code splitting**: each view's code (and the big map/chart libraries) loads only when first opened.

## The Chaos Score

1. Each active alert is worth `effect weight × (0.5 + severity ÷ 10)` points. For example, a suspension is 45 and a stop move is 4 (see `src/lib/chaos.ts`).
2. Each route's score is the sum of its alerts' points, capped at 100.
3. A line's score is the **average of its routes**, so multi-route lines (Green branches, 13 Commuter Rail lines) aren't punished just for being big.

| Score | Label |
|---|---|
| 0–14 | Smooth Sailing |
| 15–39 | Mild Mayhem |
| 40–69 | Certified Chaos |
| 70–100 | Total Meltdown |

## Tech stack

- **React 19 + TypeScript + Vite**
- **React Router**: client-side routing (SPA)
- **React Leaflet / Leaflet**: map, with Esri Canvas basemap tiles
- **Recharts**: charts
- **@mapbox/polyline**: decodes the MBTA's encoded route shapes
- **MBTA V3 API**: `/vehicles` (REST + SSE streaming), `/routes`, `/alerts`, `/shapes`, `/stops`, `/predictions`, `/trips`
- Plain CSS with custom properties (no UI framework), Google Fonts (Space Grotesk, Inter, JetBrains Mono)

## Project structure

```
src/
├── api/          mbta.ts (every API call + data conversion), types.ts (data shapes)
├── lib/          lines.ts (MBTA lines & colors), chaos.ts (score formula), format.ts (text helpers)
├── context/      transit.ts (context + useTransit hook), TransitProvider.tsx (shared live data + filters)
├── hooks/        useVehicles (SSE/polling), usePolledResource, useSavedStations, useTheme, useNow
├── components/   Layout, Header, Navbar, Controls, GreenLineBanner, ChaosGauge, LinePill, Icons, map/*
├── pages/        MapPage, AlertsPage, AnalyticsPage, CommutePage
├── App.tsx       providers + routes
└── index.css     design system (tokens, themes, layout, responsive)
```

## Running locally

```bash
cd frontend
npm install
cp .env.example .env.local   # then paste your key (optional but recommended)
npm run dev                  # http://localhost:5173
```

Get a free API key at <https://api-v3.mbta.com>. Without one the app still works, but the MBTA limits you
to 20 requests per minute and live streaming is disabled (it falls back to polling).

## Deploying to Vercel

1. Import the GitHub repo on [vercel.com/new](https://vercel.com/new).
2. Set **Root Directory** to `frontend` (Vercel auto-detects Vite).
3. Add the environment variable `VITE_MBTA_API_KEY` with your key.
4. Deploy. `vercel.json` rewrites every path to `index.html` so routes like `/alerts` work on refresh.
