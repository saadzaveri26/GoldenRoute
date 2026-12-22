#!/usr/bin/env bash
set -euo pipefail

# Stop the GoldenRoute EC2 instance to save compute charges while keeping
# the Elastic IP attached and preserving the same URL when started again.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE_FILE="${ROOT_DIR}/deploy/aws-state.json"

read -r REGION PROFILE INSTANCE_ID DOMAIN <<< "$(
  python3 - "${STATE_FILE}" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
print(s.get("region","ap-south-1"), s.get("profile","goldenroute"), s["instance_id"], s.get("domain",""))
PY
)"

echo "==> Stopping EC2 instance ${INSTANCE_ID}..."
aws ec2 stop-instances --profile "${PROFILE}" --region "${REGION}" --instance-ids "${INSTANCE_ID}" >/dev/null
aws ec2 wait instance-stopped --profile "${PROFILE}" --region "${REGION}" --instance-ids "${INSTANCE_ID}"
echo "==> Stopped. Elastic IP stays attached; URL https://${DOMAIN} will remain the same on start."
