#!/usr/bin/env bash
set -euo pipefail

# Start the stopped GoldenRoute EC2 instance and wait for status checks.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE_FILE="${ROOT_DIR}/deploy/aws-state.json"

read -r REGION PROFILE INSTANCE_ID DOMAIN <<< "$(
  python3 - "${STATE_FILE}" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
print(s.get("region","ap-south-1"), s.get("profile","goldenroute"), s["instance_id"], s.get("domain",""))
PY
)"

echo "==> Starting EC2 instance ${INSTANCE_ID}..."
aws ec2 start-instances --profile "${PROFILE}" --region "${REGION}" --instance-ids "${INSTANCE_ID}" >/dev/null
aws ec2 wait instance-status-ok --profile "${PROFILE}" --region "${REGION}" --instance-ids "${INSTANCE_ID}"
echo "==> Running. Live URL: https://${DOMAIN}"
