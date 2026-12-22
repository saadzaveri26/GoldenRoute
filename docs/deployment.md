# GoldenRoute Single-Server Deployment Runbook (AWS EC2 `t3.small`)

This guide deploys **GoldenRoute** (Caddy + built React frontend + FastAPI backend + Redis + local OSRM) onto a single **AWS EC2 `t3.small`** (2 vCPU, 2 GB RAM, Ubuntu 24.04 LTS, `x86_64`) in **`ap-south-1` (Mumbai)** with zero fixed-cost extras (no NAT Gateway, no ALB, no RDS).

---

## 1. Runtime Dependency Audit
- **PostgreSQL / PostGIS — Omitted:** The backend does not connect to Postgres at runtime; all 24 real Mumbai hospitals and recorded simulation runs (`app_build/.data/runs/42.json`) are served from lightweight Python/JSON files. Removing Postgres saves ~250–400 MB RAM.
- **Redis — Optional / Lightweight (`128 MB` cap):** Included with persistence disabled (`--save "" --appendonly no`) for fast live state/pub-sub while keeping RAM under ~25 MB.
- **OSRM — Pre-processed locally:** `osrm-extract` is memory-heavy and runs **only on your local machine** via `scripts/deploy/prepare_osrm.sh`. The EC2 instance only runs `osrm-routed --algorithm mld` (~150–350 MB RAM for the Mumbai/Thane/Navi Mumbai extract).

---

## 2. AWS Console Setup (One-Time)

### A. Launch EC2 Instance
1. Open **AWS Console → EC2** and select region **Asia Pacific (Mumbai) `ap-south-1`**.
2. Click **Launch instance**:
   - **Name:** `goldenroute-prod`
   - **AMI:** **Ubuntu Server 24.04 LTS (HVM), SSD Volume Type** (`64-bit (x86)`)
   - **Instance type:** **`t3.small`** (2 vCPU, 2 GiB RAM)
   - **Key pair:** Create or select an `.pem` key pair and save it safely (e.g., `~/.ssh/goldenroute.pem`, `chmod 400 ~/.ssh/goldenroute.pem`).
   - **Network / Security Group:** Create security group `goldenroute-sg` with inbound rules:
     - **HTTP (80):** Source `0.0.0.0/0` (needed for Let's Encrypt HTTP-01 + HTTPS redirect)
     - **HTTPS (443):** Source `0.0.0.0/0`
     - **SSH (22):** Source **My IP** only
   - **Storage:** **20 GiB `gp3`** root volume.
3. Click **Launch instance**.

### B. Attach an Elastic IP
1. Go to **EC2 → Network & Security → Elastic IPs → Allocate Elastic IP address**.
2. Select the allocated IP → **Actions → Associate Elastic IP address** → choose `goldenroute-prod`.
3. Note this public IP (referred to as `SERVER_HOST`).

### C. Free Subdomain (for Automatic HTTPS)
Caddy automatically obtains a Let's Encrypt TLS certificate when given a public domain:
- **Option 1 (DuckDNS):** Go to [duckdns.org](https://www.duckdns.org/), sign in, create `goldenroute.duckdns.org`, and point it to your Elastic IP.
- **Option 2 (sslip.io, zero signup):** Use `<your-ip-with-dashes>.sslip.io` or `<your-ip>.sslip.io` (e.g., `13.232.10.5.sslip.io`).

### D. AWS Budgets Alert
1. Go to **AWS Billing and Cost Management → Budgets → Create a budget**.
2. Choose **Zero spend** or **Monthly cost budget** (e.g. **$20 USD/month**) with email alerts at 50% and 80%.

---

## 3. Prepare Local Files & OSRM Data

1. **Create `.env.production`** at the repo root from `.env.production.example`:
   ```bash
   cp .env.production.example .env.production
   ```
   Set `DOMAIN` and `CORS_ORIGINS` to your HTTPS domain (and optionally `VITE_GOOGLE_MAPS_API_KEY` for Realism mode).

2. **Build Mumbai OSRM data locally** (requires Docker locally):
   ```bash
   bash scripts/deploy/prepare_osrm.sh
   ```
   This crops Geofabrik's Western India extract to Mumbai/Thane/Navi Mumbai (`72.75,18.85,73.15,19.35`) and writes `deploy/osrm-data/mumbai-latest.osrm*` (~120–250 MB total).

---

## 4. One-Time Server Bootstrap (`server_setup.sh`)

Copy `scripts/deploy/server_setup.sh` to your EC2 instance and run it once as `root`:
```bash
scp -i ~/.ssh/goldenroute.pem scripts/deploy/server_setup.sh ubuntu@<SERVER_HOST>:~/
ssh -i ~/.ssh/goldenroute.pem ubuntu@<SERVER_HOST> "sudo bash ~/server_setup.sh"
```
This installs Docker + Compose plugin, creates a **2 GB swap file** (`vm.swappiness=10`), enables `unattended-upgrades`, creates `/opt/goldenroute`, and enables UFW for ports `22`, `80`, and `443`.

---

## 5. Deploy & Verify

From the repo root on your local machine:
```bash
SERVER_HOST=<ELASTIC_IP> SSH_KEY=~/.ssh/goldenroute.pem bash scripts/deploy/deploy.sh
```

Run the smoke test against your live HTTPS domain:
```bash
BASE_URL=https://<YOUR_DOMAIN> bash scripts/deploy/smoke_test.sh
```

---

## 6. Operations: Health, Logs, Update, Rollback

SSH into the server (`ssh -i ~/.ssh/goldenroute.pem ubuntu@<SERVER_HOST>`), then in `/opt/goldenroute`:

- **Check container status & RAM usage:**
  ```bash
  docker compose -f docker-compose.prod.yml ps
  docker stats --no-stream
  ```
- **View logs:**
  ```bash
  docker compose -f docker-compose.prod.yml logs -f --tail=100
  docker compose -f docker-compose.prod.yml logs -f caddy backend osrm
  ```
- **Restart a service:**
  ```bash
  docker compose -f docker-compose.prod.yml restart backend
  ```
- **Update:** Re-run `scripts/deploy/deploy.sh` from your local machine (it is idempotent).
- **Rollback:** Check out the previous git commit locally and re-run `scripts/deploy/deploy.sh`.

---

## 7. Troubleshooting

- **Out-of-memory (OOM) kills:**
  - Check `dmesg -T | grep -i oom` and `docker stats --no-stream`.
  - Verify 2 GB swap is active (`free -h`).
  - Ensure `backend` runs `--workers 1` and `osrm` only loads the cropped Mumbai extract (never all of India).
- **WebSocket not connecting (mixed content):**
  - Ensure you access the site over `https://` so the frontend connects via `wss://<DOMAIN>/ws`.
  - Check `Caddyfile` has `handle /ws { reverse_proxy backend:8000 }`.
- **TLS certificate failures:**
  - Confirm DNS (`dig +short <DOMAIN>`) resolves to your Elastic IP.
  - Confirm EC2 Security Group and UFW both allow inbound TCP `80` and `443`.
  - Check `docker compose -f docker-compose.prod.yml logs caddy`.
- **OSRM not responding:**
  - Check `docker compose -f docker-compose.prod.yml logs osrm` and verify `deploy/osrm-data/mumbai-latest.osrm*` files exist.
  - Even if OSRM is temporarily down, GoldenRoute's `RoutingService` automatically falls back to its Mumbai road-circuity estimator (`route_source: "simulated"`).

---

## 8. Teardown (Stop All AWS Charges)

Use the automated teardown script (reads `deploy/aws-state.json` and deletes only GoldenRoute-created resources in order):
```bash
bash scripts/deploy/aws_teardown.sh
```
Helper scripts for daily use:
- Stop/start EC2 (keeps Elastic IP attached & preserves URL): `bash scripts/deploy/aws_stop.sh` / `bash scripts/deploy/aws_start.sh`
- Update SSH IP if your home IP changes: `bash scripts/deploy/update_ssh_ip.sh`
- Windows one-command redeploy: `powershell -ExecutionPolicy Bypass -File scripts\deploy\deploy.ps1`

1. On the EC2 instance (optional if terminating):
   ```bash
   cd /opt/goldenroute && docker compose -f docker-compose.prod.yml down -v
   ```
2. In **AWS Console → EC2 → Instances**: select `goldenroute-prod` → **Instance state → Terminate instance** (stopping alone still bills for the 20 GB EBS volume).
3. In **AWS Console → EC2 → Elastic IPs**: select your Elastic IP → **Actions → Disassociate** → **Actions → Release Elastic IP address** (AWS charges for unassociated Elastic IPs).
