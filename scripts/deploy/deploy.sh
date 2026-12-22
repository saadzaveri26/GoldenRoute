#!/usr/bin/env bash
set -euo pipefail

# Idempotent deployment script for GoldenRoute on a single EC2 host.
# Uses tar over ssh + scp (works on Linux, macOS, and Git Bash without rsync).
# Usage:
#   SERVER_HOST=1.2.3.4 SSH_KEY=~/.ssh/goldenroute-key.pem bash scripts/deploy/deploy.sh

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
VITE_API_URL="" VITE_WS_URL="" VITE_GOOGLE_MAPS_API_KEY="${VITE_GOOGLE_MAPS_API_KEY:-}" npm run build
popd >/dev/null

SSH_OPTS=(-i "${SSH_KEY}")

echo "==> Ensuring remote directories exist on ${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}..."
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${SERVER_HOST}" \
  "mkdir -p ${REMOTE_DIR}/app_build/frontend/dist ${REMOTE_DIR}/app_build/backend ${REMOTE_DIR}/app_build/.data ${REMOTE_DIR}/deploy/osrm-data"

echo "==> Streaming frontend dist, backend, data, and OSRM files via tar over ssh..."
tar -C "${ROOT_DIR}" \
  --exclude='app_build/backend/__pycache__' \
  --exclude='app_build/backend/.pytest_cache' \
  -czf - \
  app_build/frontend/dist \
  app_build/backend \
  app_build/.data \
  deploy/osrm-data \
  docker-compose.prod.yml \
  Caddyfile | \
  ssh "${SSH_OPTS[@]}" "${SSH_USER}@${SERVER_HOST}" "tar -xzf - -C ${REMOTE_DIR}"

echo "==> Copying .env.production securely (chmod 600)..."
scp "${SSH_OPTS[@]}" "${ENV_FILE}" "${SSH_USER}@${SERVER_HOST}:${REMOTE_DIR}/.env"
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${SERVER_HOST}" "chmod 600 ${REMOTE_DIR}/.env"

echo "==> Starting production containers..."
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${SERVER_HOST}" \
  "cd ${REMOTE_DIR} && docker compose -f docker-compose.prod.yml up -d --build --remove-orphans"

echo "==> Deployment complete. Container status:"
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${SERVER_HOST}" \
  "cd ${REMOTE_DIR} && docker compose -f docker-compose.prod.yml ps"
