# Ella Xu's Submission
**Date**: November 29, 2026

**Email**: elxu@bu.edu

**Class Year**: 2029/2030

**Favorite MBTA Line**: Green Line

## Core Requirements
Please check off which features you have implemented:
- [x] Built as a Single Page Application (SPA) without needing browser reloads.
- [x] An interesting and beautiful frontend design with a catchy title, apt description, and cool fonts/colors that looks good on any screen size.
- [x] Successfully fetches and renders data from an external MBTA API.
- [x] Uses React Leaflet to render an interactive map.
- [x] Includes at least one chart or graph.
- [x] Deployed the frontend.

## Extra Features (Optional)
- [ ] Routes on the map.
- [x] Real time streaming.
- [ ] Saved commutes.

## Screen Recording 
**Link**: https://drive.google.com/file/d/1Hg9DtmrxicZ40nuMWmEVzv-5oJAkfg7-/view?usp=sharing

## Live Deployment
**Link**: https://mbta-chaos-meter-one.vercel.app/

## Written Portion
1. **How did the project go? What parts of it did you most enjoy / find yourself good at?**

Building the MBTA Chaos Meter went smoothly overall. I enjoyed structuring the application into modular React components and seeing live MBTA V3 API data come together visually across both the interactive Leaflet map and the Recharts analytics chart. Designing the "Chaos Index" scoring logic—turning raw alert severity numbers into a clear 0–100 metric were my favorite parts of the build.

2. **Was this technical assessment what you expected? If you had another two weeks to work on it, what would you add or change?**

Yes—it was somewhat similar to what we learned from our past JDT workshops, but still required learning new things. One interesting quirk I discovered was that MBTA alert objects don't always populate `informed_entity.route` uniformly, so I had to combine `informed_entity` checks with header text matching to keep the analytics and alert filters accurate. If I had another two weeks, I would:
- Draw the actual subway track polylines and station markers onto the Leaflet map using the MBTA `/shapes` and `/stops` endpoints.
- Switch from 30-second HTTP polling to the MBTA V3 Server-Sent Events (SSE) stream for instant sub-second vehicle updates.
- Add a "Saved Commutes" feature using `localStorage` so riders can pin their home and destination stations to see live arrival predictions.
