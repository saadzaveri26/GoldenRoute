#!/usr/bin/env bash
set -euo pipefail

# End-to-end smoke test for a deployed GoldenRoute instance.
# Usage:
#   BASE_URL=https://goldenroute.duckdns.org bash scripts/deploy/smoke_test.sh
#   BASE_URL=https://localhost CURL_INSECURE=1 bash scripts/deploy/smoke_test.sh

BASE_URL="${BASE_URL:-https://localhost}"
CURL_FLAGS="-fsS"
if [[ "${CURL_INSECURE:-0}" == "1" ]]; then
  CURL_FLAGS="-fsSk"
fi

echo "==> 1. Checking frontend HTTPS (${BASE_URL})..."
curl ${CURL_FLAGS} "${BASE_URL}/" >/dev/null
echo "    OK"

echo "==> 2. Checking /api/health..."
HEALTH=$(curl ${CURL_FLAGS} "${BASE_URL}/api/health")
echo "    ${HEALTH}"
echo "${HEALTH}" | grep -q '"status":"ok"'

echo "==> 3. Checking WebSocket /ws initial full_state..."
WS_URL="${BASE_URL/https:/wss:}"
WS_URL="${WS_URL/http:/ws:}/ws"
python3 - "${WS_URL}" "${CURL_INSECURE:-0}" <<'PY'
import asyncio, json, ssl, sys
import websockets

ws_url = sys.argv[1]
insecure = sys.argv[2] == "1"
ssl_ctx = None
if ws_url.startswith("wss://"):
    ssl_ctx = ssl.create_default_context()
    if insecure:
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE

async def main():
    async with websockets.connect(ws_url, ssl=ssl_ctx, open_timeout=8) as ws:
        raw = await asyncio.wait_for(ws.recv(), timeout=8)
        msg = json.loads(raw)
        assert msg.get("type") == "full_state", f"Unexpected WS message: {msg.get('type')}"
        assert len(msg.get("hospitals", [])) >= 20, "Expected >= 20 hospitals in full_state"
        print(f"    OK (received full_state with {len(msg['hospitals'])} hospitals)")

asyncio.run(main())
PY

echo "==> 4. Dispatching test incident (/api/incident) & checking OSRM/route..."
INCIDENT=$(curl ${CURL_FLAGS} -X POST "${BASE_URL}/api/incident" \
  -H "Content-Type: application/json" \
  -d '{"case_type":"stroke","severity":"critical","location":{"lat":19.0176,"lon":72.8562}}')

python3 - "${INCIDENT}" <<'PY'
import json, sys
data = json.loads(sys.argv[1])
assert data.get("primary_hospital_id"), "Missing primary_hospital_id"
assert data.get("backup_hospital_id"), "Missing backup_hospital_id"
assert len(data.get("ranked_hospitals", [])) >= 20, "Expected ranked hospitals"
route = data.get("primary_route", [])
assert len(route) >= 2, "Expected primary_route geometry"
route_source = data["ranked_hospitals"][0].get("route_source")
print(f"    OK (primary={data['primary_hospital_id']}, backup={data['backup_hospital_id']}, route_pts={len(route)}, route_source={route_source})")
PY

echo "==> All smoke tests passed."
