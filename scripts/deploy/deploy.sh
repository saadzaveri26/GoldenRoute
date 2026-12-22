#!/usr/bin/env bash
set -euo pipefail

# Idempotent deployment script for GoldenRoute on a single EC2 host.
# Usage:
#   SERVER_HOST=1.2.3.4 SSH_KEY=~/.ssh/goldenroute.pem bash scripts/deploy/deploy.sh

: "${SERVER_HOST:?Set SERVER_HOST (EC2 public IP or hostname)}"
: "${SSH_KEY:?Set SSH_KEY (path to SSH private key)}"

SSH_USER="${SSH_USER:-ubuntu}"
REMOTE_DIR="${REMOTE_DIR:-/opt/goldenroute}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env.production"

if [[ ! -f "${ENV_FILE}" ]]; then
  echo "Missing ${ENV_FILE}. Copy .env.production.example to .env.production first." >&2
  exit 1
fi

if [[ ! -d "${ROOT_DIR}/deploy/osrm-data" ]] || ! ls "${ROOT_DIR}/deploy/osrm-data/"*.osrm* >/dev/null 2>&1; then
  echo "Missing processed OSRM data in deploy/osrm-data/. Run scripts/deploy/prepare_osrm.sh first." >&2
  exit 1
fi

echo "==> Loading build-time variables from .env.production..."
set -a
# shellcheck disable=SC1090
source "${ENV_FILE}"
set +a

echo "==> Building frontend production bundle..."
pushd "${ROOT_DIR}/app_build/frontend" >/dev/null
npm ci
# Production frontend derives /api and /ws from window.location.origin
VITE_API_URL="" VITE_WS_URL="" VITE_GOOGLE_MAPS_API_KEY="${VITE_GOOGLE_MAPS_API_KEY:-}" npm run build
popd >/dev/null

SSH_OPTS="-i ${SSH_KEY} -o StrictHostKeyChecking=accept-new"

echo "==> Ensuring remote directories exist on ${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}..."
ssh ${SSH_OPTS} "${SSH_USER}@${SERVER_HOST}" \
  "mkdir -p ${REMOTE_DIR}/app_build/frontend ${REMOTE_DIR}/app_build/backend ${REMOTE_DIR}/app_build/.data ${REMOTE_DIR}/deploy/osrm-data"

echo "==> Syncing frontend dist, backend, data, compose, Caddyfile, and OSRM data..."
rsync -az --delete -e "ssh ${SSH_OPTS}" "${ROOT_DIR}/app_build/frontend/dist/" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/app_build/frontend/dist/"
rsync -az --delete --exclude '.pytest_cache' --exclude '__pycache__' -e "ssh ${SSH_OPTS}" "${ROOT_DIR}/app_build/backend/" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/app_build/backend/"
rsync -az -e "ssh ${SSH_OPTS}" "${ROOT_DIR}/app_build/.data/" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/app_build/.data/"
rsync -az -e "ssh ${SSH_OPTS}" "${ROOT_DIR}/deploy/osrm-data/" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/deploy/osrm-data/"
scp ${SSH_OPTS} "${ROOT_DIR}/docker-compose.prod.yml" "${ROOT_DIR}/Caddyfile" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/"
scp ${SSH_OPTS} "${ENV_FILE}" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/.env"

echo "==> Starting production containers..."
ssh ${SSH_OPTS} "${SSH_USER}@${SERVER_HOST}" \
  "cd ${REMOTE_DIR} && docker compose -f docker-compose.prod.yml up -d --build --remove-orphans"

echo "==> Deployment complete. Container status:"
ssh ${SSH_OPTS} "${SSH_USER}@${SERVER_HOST}" \
  "cd ${REMOTE_DIR} && docker compose -f docker-compose.prod.yml ps"
