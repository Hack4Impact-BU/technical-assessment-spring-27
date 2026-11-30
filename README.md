# MBTA Chaos Meter

A real-time Boston transit dashboard that tracks active subway trains, live service alerts, and overall system disruption across the MBTA Red, Orange, Blue, and Green lines.

## Features
- **Live System Chaos Index (0–100):** Aggregates active subway alert severity ratings into a dynamic health score (*Smooth Sailing*, *Moderate Delays*, or *Peak MBTA Chaos*).
- **Interactive Transit Map:** Powered by React Leaflet, displaying real-time train coordinates color-coded by subway line with route filtering.
- **Line-by-Line Analytics:** Interactive Recharts bar chart comparing active running trains against active service alerts across each subway line.
- **Live Service Alerts Feed:** Displays active disruptions with affected route badges, severity scores, and full descriptions, synchronized with line filters.
- **Auto-Refresh Polling:** Automatically fetches updated vehicle positions and service alerts from the MBTA V3 API every 30 seconds (with manual refresh and toggle controls).

## Tech Stack
- **Frontend:** React (Vite)
- **Mapping:** Leaflet & React Leaflet
- **Data Visualization:** Recharts
- **Data Source:** MBTA V3 REST API (`/vehicles` and `/alerts`)

## Getting Started

### Prerequisites
- Node.js (v18+)
- An optional MBTA V3 API Key (recommended to avoid rate limits)

### Installation & Setup
1. Clone the repository and install dependencies:
   ```bash
   npm install
2. Create a .env file in the root directory and add your MBTA API key 
    ```bash
    VITE_MBTA_API_KEY=your_mbta_api_key_here
3. Start the local development server 
    ```bash
    npm run dev
