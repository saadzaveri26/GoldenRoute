#!/usr/bin/env bash
set -euo pipefail

# Update SSH (port 22) ingress rule on goldenroute-sg to your current public IP.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE_FILE="${ROOT_DIR}/deploy/aws-state.json"

read -r REGION PROFILE SG_ID OLD_CIDR <<< "$(
  python3 - "${STATE_FILE}" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
print(s.get("region","ap-south-1"), s.get("profile","goldenroute"), s["security_group_id"], s.get("ssh_cidr",""))
PY
)"

NEW_IP="$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')"
NEW_CIDR="${NEW_IP}/32"

if [[ "${OLD_CIDR}" == "${NEW_CIDR}" ]]; then
  echo "SSH rule already set to ${NEW_CIDR}."
  exit 0
fi

if [[ -n "${OLD_CIDR}" ]]; then
  aws ec2 revoke-security-group-ingress --profile "${PROFILE}" --region "${REGION}" \
    --group-id "${SG_ID}" --protocol tcp --port 22 --cidr "${OLD_CIDR}" || true
fi

aws ec2 authorize-security-group-ingress --profile "${PROFILE}" --region "${REGION}" \
  --group-id "${SG_ID}" --protocol tcp --port 22 --cidr "${NEW_CIDR}"

python3 - "${STATE_FILE}" "${NEW_CIDR}" <<'PY'
import json, sys
p, cidr = sys.argv[1], sys.argv[2]
s = json.load(open(p))
s["ssh_cidr"] = cidr
json.dump(s, open(p, "w"), indent=2)
PY

echo "Updated SSH ingress on ${SG_ID} to ${NEW_CIDR}."
