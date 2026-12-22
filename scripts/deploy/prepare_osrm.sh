#!/usr/bin/env bash
set -euo pipefail

# Prepare a cropped Mumbai + Thane + Navi Mumbai OSRM (MLD) dataset locally in Docker.
# The production EC2 server only runs osrm-routed and never extracts OSM data.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
OUT_DIR="${ROOT_DIR}/deploy/osrm-data"
OSRM_IMAGE="ghcr.io/project-osrm/osrm-backend:v5.27.1"
PBF_URL="https://download.geofabrik.de/asia/india/western-zone-latest.osm.pbf"

# Bounding box covering Mumbai island, suburbs, Thane, and Navi Mumbai
BBOX="72.75,18.85,73.15,19.35"

mkdir -p "${OUT_DIR}"

if [[ ! -f "${OUT_DIR}/western-zone-latest.osm.pbf" ]]; then
  echo "==> Downloading India Western Zone OSM extract..."
  curl -fL "${PBF_URL}" -o "${OUT_DIR}/western-zone-latest.osm.pbf"
fi

echo "==> Cropping to Mumbai/Thane/Navi Mumbai bbox (${BBOX})..."
docker run --rm -v "${OUT_DIR}:/data" debian:bookworm-slim bash -c \
  "apt-get update -qq && apt-get install -y -qq --no-install-recommends osmium-tool >/dev/null && osmium extract -b ${BBOX} /data/western-zone-latest.osm.pbf -O -o /data/mumbai-latest.osm.pbf"

echo "==> Running osrm-extract (car profile)..."
docker run --rm -t -v "${OUT_DIR}:/data" "${OSRM_IMAGE}" \
  osrm-extract -p /opt/car.lua /data/mumbai-latest.osm.pbf

echo "==> Running osrm-partition (MLD)..."
docker run --rm -t -v "${OUT_DIR}:/data" "${OSRM_IMAGE}" \
  osrm-partition /data/mumbai-latest.osrm

echo "==> Running osrm-customize (MLD)..."
docker run --rm -t -v "${OUT_DIR}:/data" "${OSRM_IMAGE}" \
  osrm-customize /data/mumbai-latest.osrm

echo "==> Removing raw PBFs to keep deploy/osrm-data/ lean..."
rm -f "${OUT_DIR}/western-zone-latest.osm.pbf" "${OUT_DIR}/mumbai-latest.osm.pbf"

echo "==> Processed OSRM files in ${OUT_DIR}:"
ls -lh "${OUT_DIR}"/mumbai-latest.osrm*
du -sh "${OUT_DIR}"
