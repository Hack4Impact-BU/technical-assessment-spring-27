---

# Boston Transit | Chaos Meter

**Bringing order to Boston's daily transit chaos.**

## Project Overview

Boston Transit Chaos Meter is a responsive Single Page Application (SPA) that visualizes real-time Boston transit data using the official MBTA V3 API.

The application provides an interactive transit dashboard where users can track active vehicles, explore service disruptions, analyze transit conditions, and personalize their daily commutes. It also introduces a custom Chaos Score that estimates the level of disruption across the MBTA network.

The project was developed as part of the Hack4Impact Boston University Spring 2027 Technical Assessment.

## Live Deployment

[Explore Boston Transit Chaos Meter](https://mbta-chaos-meter.netlify.app/)

## Features

### Live Map

- Interactive map centered on Greater Boston using React Leaflet and OpenStreetMap.
- Live vehicle locations across eight MBTA transit categories.
- Color-coded vehicle markers using the MBTA transit color palette.
- Interactive vehicle popups displaying route information, direction, current status, stop information, and update timestamps.
- Transit category filtering and individual route search.
- Manual refresh and automatic updates every 15 seconds.
- Toggleable transit route paths using decoded MBTA shape geometry.
- Cached route geometry to reduce redundant API requests.
- Animated, collapsible map legend.
- Automatic popup centering for improved visibility on desktop and mobile devices.
- API connection status and last refreshed timestamp.

### Service Alerts

- Live service alerts and disruptions retrieved from the MBTA V3 API.
- Filtering controls to identify relevant service disruptions.
- Color-coded alert severity indicators.
- Detailed service disruption information.
- Responsive presentation of service alerts.
- Loading, empty, and error states.

### Analytics

- System-wide Chaos Score ranging from 0 to 100.
- Individual Chaos Scores for all eight transit categories.
- Transit categories ranked by their Chaos Scores.
- Color-coded chaos classifications and animated progress bars.
- Bar chart comparing active vehicles by transit category.
- Donut chart displaying alert severity distribution.
- Horizontal bar chart comparing active alerts by transit category.
- Interactive chart tooltips.
- Responsive chart labels for smaller mobile devices.
- Manual refresh and automatic updates every 60 seconds.
- Expandable explanation of the Chaos Score methodology.

### My Commute

- Searchable MBTA stations, stops, and individual platforms.
- Search results that distinguish between parent stations and individual boarding locations.
- Ability to bookmark frequently used stops.
- Persistent saved stops using browser local storage.
- Live arrival and departure predictions for saved stops.
- Ability to remove previously saved stops.
- Loading, empty, and error states for arrival predictions.

## Supported Transit Categories

The application supports the following eight MBTA transit categories:

| Transit Category | Color |
| --- | --- |
| Red Line | `#DA291C` |
| Orange Line | `#ED8B00` |
| Blue Line | `#003DA5` |
| Green Line | `#00843D` |
| Commuter Rail | `#80276C` |
| Silver Line | `#7C878E` |
| Bus | `#FFC72C` |
| Ferry | `#008EAA` |

The Mattapan Line is grouped with the Red Line, and the four Green Line branches are grouped under the Green Line category.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React | Component-based frontend development |
| Vite | Development server and production bundling |
| React Router | Client-side navigation |
| JavaScript | Application logic and data processing |
| CSS | Responsive styling, transitions, and animations |
| Leaflet | Interactive mapping |
| React Leaflet | React integration with Leaflet |
| OpenStreetMap | Geographic map tiles |
| Recharts | Interactive data visualization |
| MBTA V3 API | Real-time transit data |
| Local Storage | Persistent saved stops |
| ESLint | Static analysis and code quality |
| Netlify | Production hosting and continuous deployment |

## MBTA API Integration

The application retrieves transit information from the official MBTA V3 API.

**Base URL:** `https://api-v3.mbta.com`

| Endpoint | Purpose |
| --- | --- |
| `/vehicles` | Retrieve active vehicle locations, statuses, and route relationships |
| `/routes` | Retrieve transit route information and metadata |
| `/alerts` | Retrieve active service disruptions and severity information |
| `/shapes` | Retrieve encoded geographic route geometry |
| `/stops` | Retrieve stations, stops, and platform information |
| `/predictions` | Retrieve estimated arrival and departure times |

The application processes API responses to associate vehicles, routes, stops, alerts, and predictions with their corresponding transit categories.

API requests are organized through a shared API service to promote code reuse and maintainability.

**API Documentation:** [MBTA V3 API Documentation](https://api-v3.mbta.com/docs/swagger/index.html)

## Chaos Score Methodology

The Chaos Score is a custom metric ranging from 0 to 100 that estimates the level of disruption across the MBTA network.

The score incorporates alert severity, disruption type, and active vehicle counts to provide a relative estimate of transit conditions.

### 1. Weighted Alert Impact

Each active alert is assigned an impact score by multiplying its MBTA-provided severity rating by a custom disruption weight associated with its effect.

```text
Alert Impact = Alert Severity × Effect Weight
```

Alert effects that significantly disrupt transit operations receive higher weights than informational alerts or minor service changes.

| Alert Effect | Weight |
| --- | ---: |
| Suspension | 2.0 |
| Shuttle | 1.8 |
| Significant Delay | 1.8 |
| Stop Closure | 1.5 |
| Station Closure | 1.5 |
| Delay | 1.4 |
| Detour | 1.2 |
| Service Change | 1.2 |
| Reduced Service | 1.2 |
| Unrecognized Effect | 1.0 |
| Elevator Closure | 0.8 |
| Access Issue | 0.8 |
| Escalator Closure | 0.6 |
| Parking Issue | 0.3 |
| Bike Issue | 0.3 |
| Information | 0.2 |
| Extra Service | 0.0 |

Alerts with missing severity values contribute zero impact.

The weighted impacts of all alerts affecting a transit category are summed to calculate its total disruption impact.

```text
Total Impact = Sum of Weighted Alert Impacts
```

An alert affecting multiple routes within the same transit category is counted only once for that category. However, an alert affecting multiple transit categories can contribute to each affected category.

### 2. Vehicle Normalization

Transit categories differ significantly in operational size. For example, the MBTA typically operates considerably more buses than ferries.

To account for these differences, the total weighted alert impact is normalized using the number of active vehicles in each category.

```text
Normalization Factor = max(Active Vehicles, 10)
```

A minimum normalization factor of 10 prevents division by zero and reduces disproportionately high scores for smaller transit categories.

### 3. Individual Transit Category Chaos Score

The Chaos Score for each transit category is calculated using the following formula:

```text
Chaos Score = round(
    (Total Impact / (Total Impact + Normalization Factor)) × 100
)
```

This formula produces a bounded score that increases toward 100 as weighted disruption increases relative to active vehicle counts.

A transit category with no weighted alert impact receives a Chaos Score of zero.

### Example Calculation

Suppose a transit category has 20 active vehicles and the following three active alerts:

| Alert Effect | Severity | Weight | Impact |
| --- | ---: | ---: | ---: |
| Suspension | 8 | 2.0 | 16.0 |
| Delay | 5 | 1.4 | 7.0 |
| Information | 2 | 0.2 | 0.4 |

The total weighted impact is:

```text
Total Impact = 16.0 + 7.0 + 0.4
             = 23.4
```

The normalization factor is:

```text
Normalization Factor = max(20, 10)
                     = 20
```

The resulting Chaos Score is:

```text
Chaos Score = round((23.4 / (23.4 + 20)) × 100)
            = round(53.92)
            = 54
```

This transit category would receive a classification of Moderate Chaos.

### 4. Chaos Classification

Each Chaos Score is assigned a classification and corresponding display color.

| Score Range | Classification | Color |
| --- | --- | --- |
| 0–19 | Smooth Sailing | Green |
| 20–39 | Minor Disruptions | Lime |
| 40–59 | Moderate Chaos | Yellow |
| 60–79 | High Chaos | Orange |
| 80–100 | Extreme Chaos | Red |

### 5. System-wide Chaos Score

The system-wide Chaos Score is calculated by taking the arithmetic mean of the eight individual transit category scores and rounding to the nearest integer.

```text
System-wide Chaos Score = round(
    Sum of Individual Transit Category Scores / 8
)
```

Each transit category contributes equally to the overall score, regardless of its fleet size. This prevents larger transit categories, such as buses, from dominating the system-wide score solely because of their operational size.

### Methodology Limitations

The Chaos Score is an unofficial, heuristic estimate of general service disruption.

The disruption weights, minimum normalization factor, and classification thresholds are custom design decisions rather than statistically validated MBTA reliability measurements.

Additionally, a decrease in active vehicles does not necessarily indicate a service disruption. Vehicle counts may fluctuate throughout the day because of scheduled service changes, operating hours, or other factors.

The Chaos Score does not directly measure actual delays, scheduled service completion, fleet utilization, or individual passenger travel conditions.

## Getting Started

### Prerequisites

Before running the application locally, ensure that you have the following:

- A compatible version of Node.js.
- npm.
- An MBTA V3 API key.

An API key can be obtained through the [MBTA API Portal](https://api-v3.mbta.com/).

### Local Installation

1. Clone this repository and navigate to the project directory.

2. Install the project dependencies:

   ```bash
   npm install
   ```

3. Create a local environment configuration file by copying `.env.example`:

   ```bash
   cp .env.example .env
   ```

4. Open the `.env` file and replace the placeholder with your MBTA API key:

   ```env
   VITE_MBTA_API_KEY=your_mbta_api_key_here
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open the local URL displayed in your terminal.

### Environment Variables

| Variable | Description |
| --- | --- |
| `VITE_MBTA_API_KEY` | API key used to authenticate requests to the MBTA V3 API |

The `.env` file should not be committed to version control. The `.env.example` file provides a configuration template without containing an actual API key.

Because this is a frontend-only Vite application, environment variables prefixed with `VITE_` are included in the client-side build and should not be treated as private server-side credentials.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm install` | Install project dependencies |
| `npm run dev` | Start the development server |
| `npm run lint` | Check the code for linting issues |
| `npm run build` | Generate a production build |
| `npm run preview` | Preview the production build locally |

## Application Architecture

The application is organized into reusable components, individual page views, shared API services, and utility functions.

### Pages

| Page | Route | Purpose |
| --- | --- | --- |
| Live Map | `/` | Track active MBTA vehicles and route paths |
| Service Alerts | `/alerts` | Explore active service disruptions |
| Analytics | `/analytics` | Visualize transit data and Chaos Scores |
| My Commute | `/commute` | Manage saved stops and view arrival predictions |

React Router enables navigation between these pages without requiring browser reloads.

### Data Management

React hooks are used to manage application state, API requests, derived data, and component lifecycles.

- `useState` manages application data and user interface state.
- `useEffect` handles API fetching, polling intervals, and lifecycle cleanup.
- `useMemo` memoizes derived data and analytics calculations.
- `useCallback` provides stable references to reusable functions.
- `useRef` tracks active requests and caches route geometry.

The application does not require a separate backend or database. Saved commute stops are persisted locally using the browser's local storage.

## Design and Accessibility

The application features a consistent dark interface inspired by the MBTA transit color palette.

Design elements include:

- Inter typography for general interface text.
- Space Grotesk typography for headings and numerical displays.
- A custom minimalist gauge logo.
- Consistent cards, buttons, toggles, and navigation components.
- Transit-specific colors throughout maps and charts.
- Smooth transitions and subtle animations.
- Responsive layouts for desktop, tablet, and mobile devices.
- Responsive chart labels and map popups.

Accessibility considerations include:

- Semantic HTML elements.
- Accessible form labels.
- Keyboard-accessible interactive controls.
- Descriptive ARIA attributes where appropriate.
- Visible loading, empty, and error states.
- Reduced-motion support for animations.
- Text-based classifications alongside color-coded Chaos Scores.

## Performance and Optimization

Several optimizations were implemented to improve application performance, reduce unnecessary API requests, and provide a smoother user experience.

### Code Splitting

Secondary application pages are loaded on demand using `React.lazy` and `Suspense`.

This reduces the amount of JavaScript required during the initial application load by deferring page-specific code until the user navigates to that page.

### API Request Management

- Concurrent fetching of independent API datasets where appropriate.
- Prevention of overlapping refresh requests.
- Protection against outdated API responses.
- Automatic cleanup of polling intervals when leaving a page.
- Preservation of previously retrieved data when refresh requests fail.

### Map Optimization

- Cached route geometry to reduce redundant requests to the `/shapes` endpoint.
- Selective rendering of route paths based on user preferences and transit filters.
- Use of canonical route shapes where appropriate to reduce unnecessary overlapping paths.
- Individual bus route selection to prevent excessive route geometry from cluttering the map.
- Toggleable route paths to give users control over map complexity.

### Rendering Optimization

- Memoization of derived analytics data.
- Efficient route lookup structures.
- Optimized font loading.
- Responsive chart formatting.
- Reduced-motion support for animations.

### Lighthouse Audit

The deployed application was evaluated using Google Chrome Lighthouse.

| Category | Score |
| --- | ---: |
| Performance | 94/100 |
| Accessibility | 100/100 |
| Best Practices | 100/100 |
| SEO | 100/100 |

Lighthouse scores may vary depending on network conditions, device performance, browser configuration, and external API response times.

## Deployment

The application is deployed using Netlify with continuous deployment from the GitHub repository.

| Deployment Setting | Value |
| --- | --- |
| Hosting Platform | Netlify |
| Production Branch | `main` |
| Build Command | `npm run build` |
| Publish Directory | `dist` |
| Environment Variable | `VITE_MBTA_API_KEY` |

Netlify automatically builds and deploys the application when changes are pushed to the connected production branch.

Client-side routing is supported so users can navigate directly to individual application pages.

**Live Application:** [https://mbta-chaos-meter.netlify.app/](https://mbta-chaos-meter.netlify.app/)

## Technical Assessment Requirements

### Core Requirements

- [x] Built as a Single Page Application (SPA) without requiring browser reloads.
- [x] Polished and responsive frontend with a catchy title, description, custom typography, and transit-inspired colors.
- [x] Successfully fetches and renders live data from the MBTA V3 API.
- [x] Uses React Leaflet to render an interactive map with live vehicle markers and detailed popups.
- [x] Includes charts and graphs that visualize transit data.
- [x] Deployed the frontend.

### Extra Features

- [x] Transit route paths displayed on the map using the `/shapes` endpoint.
- [ ] Real-time streaming using Server-Sent Events (SSE).
- [x] Saved commutes with local storage persistence and live arrival predictions.

Live data updates are implemented using interval polling rather than Server-Sent Events.

## Testing

The application was tested across desktop and mobile layouts, with particular attention to:

- Client-side navigation.
- Live API integration.
- Vehicle marker rendering and interactive popups.
- Transit category filtering and route search.
- Manual and automatic data refreshes.
- Route path visibility and caching.
- Service alert filtering.
- Analytics calculations and chart rendering.
- Responsive chart labels.
- Stop search and selection.
- Saved stop persistence.
- Live arrival predictions.
- Production deployment.
- Browser console errors.
- Lighthouse performance, accessibility, best practices, and SEO audits.

ESLint and Vite's production build process were also used to identify code quality and build issues.

## Known Limitations

- Live transit data depends on the availability and accuracy of the MBTA V3 API.
- Vehicle locations may occasionally appear outside their expected route paths because of reported location inaccuracies, route geometry differences, or temporary service changes.
- Arrival and departure predictions are estimates and may change as transit conditions evolve.
- Some stops may not have available predictions at a given time.
- Active vehicle counts do not represent the percentage of the total MBTA fleet currently operating.
- The Chaos Score is a heuristic estimate rather than an official measurement of transit reliability.
- Saved stops are stored locally in the user's browser and do not synchronize across devices.
- Live data updates use interval polling rather than Server-Sent Events.
- Map tile loading depends on the availability of OpenStreetMap and the user's network connection.

## Future Improvements

Potential improvements to the application include:

- Implementing Server-Sent Events for continuous vehicle updates.
- Tracking historical Chaos Scores to visualize disruption trends over time.
- Incorporating scheduled service data to improve Chaos Score normalization.
- Developing more sophisticated delay, headway, and service reliability analytics.
- Adding personalized service alerts for saved commute stops.
- Supporting user accounts and cross-device synchronization of saved commutes.
- Introducing a backend API proxy for improved API key management and centralized caching.
- Expanding automated testing for API integration, analytics calculations, and user interactions.

## Acknowledgments

- [MBTA](https://www.mbta.com/) for providing publicly accessible transit data through the MBTA V3 API.
- [OpenStreetMap](https://www.openstreetmap.org/) contributors for geographic map data.
- [React Leaflet](https://react-leaflet.js.org/) for interactive mapping tools.
- [Recharts](https://recharts.org/) for data visualization tools.
- Hack4Impact at Boston University for providing the technical assessment and an opportunity to explore new web development technologies.

## Disclaimer

Transit information is provided for informational purposes only. The Chaos Score is a custom estimate of transit disruption and should not be interpreted as an official MBTA service reliability metric.