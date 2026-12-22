#!/usr/bin/env bash
set -euo pipefail

# Exact teardown of GoldenRoute AWS resources recorded in deploy/aws-state.json.
# Never touches resources outside deploy/aws-state.json.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE_FILE="${ROOT_DIR}/deploy/aws-state.json"

if [[ ! -f "${STATE_FILE}" ]]; then
  echo "Missing ${STATE_FILE}. Nothing to tear down." >&2
  exit 1
fi

read -r REGION PROFILE ACCOUNT_ID INSTANCE_ID EIP_ALLOC_ID SG_ID KEY_NAME BUDGET_NAME <<< "$(
  python3 - "${STATE_FILE}" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
print(
    s.get("region", "ap-south-1"),
    s.get("profile", "goldenroute"),
    s.get("account_id", ""),
    s.get("instance_id", ""),
    s.get("eip_allocation_id", ""),
    s.get("security_group_id", ""),
    s.get("key_pair_name", ""),
    s.get("budget_name", ""),
)
PY
)"

echo "Resources to delete in ${REGION} (profile: ${PROFILE}):"
echo "  1. EC2 Instance:    ${INSTANCE_ID}"
echo "  2. Elastic IP:      ${EIP_ALLOC_ID}"
echo "  3. Security Group:  ${SG_ID}"
echo "  4. Key Pair:        ${KEY_NAME}"
echo "  5. Budget (opt.):   ${BUDGET_NAME}"
echo ""
read -r -p "Type 'yes' to terminate and delete these resources: " CONFIRM
if [[ "${CONFIRM}" != "yes" ]]; then
  echo "Aborted."
  exit 0
fi

if [[ -n "${INSTANCE_ID}" ]]; then
  echo "==> Terminating EC2 instance ${INSTANCE_ID}..."
  aws ec2 terminate-instances --profile "${PROFILE}" --region "${REGION}" --instance-ids "${INSTANCE_ID}" >/dev/null
  echo "==> Waiting for instance termination..."
  aws ec2 wait instance-terminated --profile "${PROFILE}" --region "${REGION}" --instance-ids "${INSTANCE_ID}"
fi

if [[ -n "${EIP_ALLOC_ID}" ]]; then
  echo "==> Releasing Elastic IP ${EIP_ALLOC_ID}..."
  aws ec2 release-address --profile "${PROFILE}" --region "${REGION}" --allocation-id "${EIP_ALLOC_ID}"
fi

if [[ -n "${SG_ID}" ]]; then
  echo "==> Deleting Security Group ${SG_ID}..."
  aws ec2 delete-security-group --profile "${PROFILE}" --region "${REGION}" --group-id "${SG_ID}"
fi

if [[ -n "${KEY_NAME}" ]]; then
  echo "==> Deleting Key Pair ${KEY_NAME}..."
  aws ec2 delete-key-pair --profile "${PROFILE}" --region "${REGION}" --key-name "${KEY_NAME}"
fi

if [[ -n "${BUDGET_NAME}" && -n "${ACCOUNT_ID}" ]]; then
  read -r -p "Also delete AWS Budget '${BUDGET_NAME}'? [y/N]: " DEL_BUDGET
  if [[ "${DEL_BUDGET}" == "y" || "${DEL_BUDGET}" == "Y" ]]; then
    aws budgets delete-budget --profile "${PROFILE}" --region "${REGION}" --account-id "${ACCOUNT_ID}" --budget-name "${BUDGET_NAME}"
  fi
fi

echo "==> Teardown complete."
