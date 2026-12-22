#!/usr/bin/env bash
set -euo pipefail

# Run once on a fresh Ubuntu 24.04 EC2 instance (e.g., t3.small, 2 GB RAM).
# Installs Docker + Compose plugin, adds 2 GB swap, enables unattended upgrades,
# creates /opt/goldenroute, and configures UFW (22, 80, 443 only).

if [[ "${EUID}" -ne 0 ]]; then
  echo "Please run as root (e.g., sudo bash server_setup.sh)" >&2
  exit 1
fi

APP_DIR="${APP_DIR:-/opt/goldenroute}"

echo "==> Updating apt packages and installing prerequisites..."
apt-get update -y
apt-get install -y ca-certificates curl gnupg ufw unattended-upgrades

echo "==> Installing Docker Engine and Docker Compose plugin..."
install -m 0755 -d /etc/apt/keyrings
if [[ ! -f /etc/apt/keyrings/docker.asc ]]; then
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
fi

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "${VERSION_CODENAME}") stable" | \
  tee /etc/apt/sources.list.d/docker.list > /dev/null

apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
usermod -aG docker "${SUDO_USER:-ubuntu}" || true

echo "==> Configuring 2 GB swap file..."
if [[ ! -f /swapfile ]]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
sysctl -w vm.swappiness=10
grep -q '^vm.swappiness=' /etc/sysctl.conf && \
  sed -i 's/^vm.swappiness=.*/vm.swappiness=10/' /etc/sysctl.conf || \
  echo 'vm.swappiness=10' >> /etc/sysctl.conf

echo "==> Enabling unattended security upgrades..."
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Creating app directory ${APP_DIR}..."
mkdir -p "${APP_DIR}"
chown -R "${SUDO_USER:-ubuntu}:${SUDO_USER:-ubuntu}" "${APP_DIR}"

echo "==> Configuring UFW firewall (22, 80, 443)..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo ""
echo "========================================"
echo " GoldenRoute Server Setup Complete"
echo "========================================"
echo " Docker:    $(docker --version)"
echo " Compose:   $(docker compose version)"
echo " Swap:      $(free -h | awk '/Swap:/ {print $2}')"
echo " App dir:   ${APP_DIR}"
echo " Firewall:  $(ufw status | tr '\n' '; ')"
echo "========================================"
