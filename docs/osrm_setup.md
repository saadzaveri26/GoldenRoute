# Local OSRM Setup (Mumbai)

GoldenRoute runs OSRM locally in Docker on a Mumbai/Maharashtra OpenStreetMap extract so routing does not depend on the public OSRM demo server.

## 1. Download and prepare the OSM extract
Place `mumbai-latest.osm.pbf` (or a cropped Maharashtra extract) into `app_build/.data/osrm/`, then run:

```bash
docker run --rm -t -v "${PWD}/app_build/.data/osrm:/data" ghcr.io/project-osrm/osrm-backend:latest \
  osrm-extract -p /opt/car.lua /data/mumbai-latest.osm.pbf

docker run --rm -t -v "${PWD}/app_build/.data/osrm:/data" ghcr.io/project-osrm/osrm-backend:latest \
  osrm-partition /data/mumbai-latest.osrm

docker run --rm -t -v "${PWD}/app_build/.data/osrm:/data" ghcr.io/project-osrm/osrm-backend:latest \
  osrm-customize /data/mumbai-latest.osrm
```

## 2. Start OSRM
```bash
docker compose -f scripts/docker-compose.osrm.yml up -d
```

When OSRM is running at `OSRM_URL` (`http://localhost:5000`), `RoutingService` marks routes `source: "real"`. If OSRM is offline, `RoutingService` falls back to a deterministic Mumbai road-circuity estimator and marks routes `source: "simulated"`.
