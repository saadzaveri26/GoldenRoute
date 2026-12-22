param(
    [string]$ServerHost = $env:SERVER_HOST,
    [string]$SshKey = $env:SSH_KEY,
    [string]$SshUser = $(if ($env:SSH_USER) { $env:SSH_USER } else { "ubuntu" }),
    [string]$RemoteDir = $(if ($env:REMOTE_DIR) { $env:REMOTE_DIR } else { "/opt/goldenroute" })
)

$ErrorActionPreference = "Stop"
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$StateFile = Join-Path $RootDir "deploy\aws-state.json"

if ((-not $ServerHost -or -not $SshKey) -and (Test-Path $StateFile)) {
    $State = Get-Content $StateFile -Raw | ConvertFrom-Json
    if (-not $ServerHost) { $ServerHost = $State.elastic_ip }
    if (-not $SshKey) { $SshKey = $State.key_path }
}

if (-not $ServerHost -or -not $SshKey) {
    throw "Provide -ServerHost and -SshKey (or set SERVER_HOST / SSH_KEY, or have deploy/aws-state.json)."
}

$EnvFile = Join-Path $RootDir ".env.production"
if (-not (Test-Path $EnvFile)) {
    throw "Missing .env.production. Copy .env.production.example first."
}

$OsrmDir = Join-Path $RootDir "deploy\osrm-data"
if (-not (Test-Path (Join-Path $OsrmDir "mumbai-latest.osrm.ebg"))) {
    throw "Missing OSRM data in deploy/osrm-data/. Run scripts/deploy/prepare_osrm.ps1 first."
}

# Load VITE_GOOGLE_MAPS_API_KEY quietly for frontend build
Get-Content $EnvFile | ForEach-Object {
    if ($_ -match '^VITE_GOOGLE_MAPS_API_KEY=(.*)$') {
        $env:VITE_GOOGLE_MAPS_API_KEY = $Matches[1].Trim()
    }
}
$env:VITE_API_URL = ""
$env:VITE_WS_URL = ""

Write-Host "==> Building frontend production bundle..."
Push-Location (Join-Path $RootDir "app_build\frontend")
try {
    npm run build
    if ($LASTEXITCODE -ne 0) { throw "Frontend build failed" }
} finally {
    Pop-Location
}

Write-Host "==> Preparing remote directory ${RemoteDir} on ${ServerHost}..."
ssh -i $SshKey "${SshUser}@${ServerHost}" `
    "mkdir -p ${RemoteDir}/app_build/frontend/dist ${RemoteDir}/app_build/backend ${RemoteDir}/app_build/.data ${RemoteDir}/deploy/osrm-data"
if ($LASTEXITCODE -ne 0) { throw "SSH mkdir failed" }

Write-Host "==> Streaming build, backend, data, and OSRM files via tar over ssh..."
Push-Location $RootDir
try {
    $TarTmp = Join-Path $env:TEMP "goldenroute-deploy.tar.gz"
    tar.exe --exclude="app_build/backend/__pycache__" --exclude="app_build/backend/.pytest_cache" `
        -czf $TarTmp `
        app_build/frontend/dist app_build/backend app_build/.data deploy/osrm-data docker-compose.prod.yml Caddyfile
    if ($LASTEXITCODE -ne 0) { throw "tar failed" }

    scp.exe -i $SshKey $TarTmp "${SshUser}@${ServerHost}:/tmp/goldenroute-deploy.tar.gz"
    if ($LASTEXITCODE -ne 0) { throw "scp archive failed" }
    Remove-Item -Force -ErrorAction SilentlyContinue $TarTmp
} finally {
    Pop-Location
}

Write-Host "==> Extracting archive and copying .env securely (chmod 600)..."
scp.exe -i $SshKey $EnvFile "${SshUser}@${ServerHost}:${RemoteDir}/.env"
if ($LASTEXITCODE -ne 0) { throw "scp .env failed" }

ssh -i $SshKey "${SshUser}@${ServerHost}" `
    "tar -xzf /tmp/goldenroute-deploy.tar.gz -C ${RemoteDir} && rm -f /tmp/goldenroute-deploy.tar.gz && chmod 600 ${RemoteDir}/.env && sed -i 's/\r$//' ${RemoteDir}/Caddyfile ${RemoteDir}/.env"
if ($LASTEXITCODE -ne 0) { throw "Remote extract failed" }

Write-Host "==> Starting production containers..."
ssh -i $SshKey "${SshUser}@${ServerHost}" `
    "cd ${RemoteDir} && docker compose -f docker-compose.prod.yml up -d --build --remove-orphans"
if ($LASTEXITCODE -ne 0) { throw "docker compose up failed" }

Write-Host "==> Deployment complete. Container status:"
ssh -i $SshKey "${SshUser}@${ServerHost}" `
    "cd ${RemoteDir} && docker compose -f docker-compose.prod.yml ps"
