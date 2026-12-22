# GoldenRoute Tech Stack

If you add or change a dependency, update this file in the same task.

## Frontend (`app_build/frontend`)
- **React 19 + TypeScript**: Component model and static typing for the control-room UI and state management.
- **Vite**: Fast local dev server, HMR, and production bundling.
- **Tailwind CSS**: Utility-first styling for panels, overlays, and responsive layout.
- **MapLibre GL JS**: Free, API-key-free vector/raster map rendering of Mumbai with 3D tilt support.
- **deck.gl**: GPU-accelerated 3D data visualization layers (`@deck.gl/core`, `@deck.gl/layers`, `@deck.gl/mapbox`, `@deck.gl/geo-layers`, `@deck.gl/extensions`) for hospital readiness towers, dashed/solid ambulance trails, flood/traffic zones, and optional Google Photorealistic 3D Tiles (`Tile3DLayer`).
- **@loaders.gl/3d-tiles**: OGC 3D Tiles loader (`Tiles3DLoader`) for Google Photorealistic 3D Tiles in Realism mode.

## Backend (`app_build/backend`)
- **FastAPI (Python)**: Async HTTP API and WebSocket server for readiness ranking, scenario triggers, and live state streaming.
- **Uvicorn**: ASGI server for running FastAPI in development and production.
- **WebSockets**: Real-time bidirectional streaming of ambulance positions, readiness updates, and scenario events.
- **Redis**: In-memory store (`redis:7.4.2-alpine`, persistence disabled for low RAM).
- **Static JSON / Python Seed Data**: Real Mumbai hospital metadata and recorded simulation runs (`app_build/.data/`), replacing PostgreSQL/PostGIS at runtime to save ~250–400 MB RAM on a 2 GB `t3.small` instance.

## Routing
- **OSRM (Open Source Routing Machine) on OpenStreetMap data**: Local deterministic road routing for Mumbai with time-of-day and flood-zone travel time adjustments.

## Machine Learning
- **scikit-learn / XGBoost**: Readiness prior model trained on simulated historical hospital and traffic data.

## Hosting & Tooling
- **AWS EC2 (`t3.small`, Ubuntu 24.04, `ap-south-1`) + Docker Compose**: Single-server production host running Caddy, FastAPI, Redis, and OSRM within 1.54 GB container memory limits + 2 GB swap.
- **Caddy (`caddy:2.9.1-alpine`)**: Static frontend serving, `/api` & `/ws` reverse proxy, zstd/gzip compression, and automatic Let's Encrypt HTTPS.
- **Impeccable**: Design system, UI critique, accessibility audit, and craft verification (`PRODUCT.md`, `DESIGN.md`).
