$ErrorActionPreference = "Stop"

# Windows PowerShell equivalent of prepare_osrm.sh (uses Docker Desktop directly)
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$OutDir = Join-Path $RootDir "deploy\osrm-data"
$OsrmImage = "ghcr.io/project-osrm/osrm-backend:v5.27.1"
$PbfUrl = "https://download.geofabrik.de/asia/india/western-zone-latest.osm.pbf"
$Bbox = "72.75,18.85,73.15,19.35"

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$PbfPath = Join-Path $OutDir "western-zone-latest.osm.pbf"

if (-not (Test-Path $PbfPath)) {
    Write-Host "==> Downloading India Western Zone OSM extract..."
    curl.exe -fL $PbfUrl -o $PbfPath
    if ($LASTEXITCODE -ne 0) { throw "Download failed" }
}

Write-Host "==> Cropping to Mumbai/Thane/Navi Mumbai bbox ($Bbox)..."
docker run --rm -v "${OutDir}:/data" debian:bookworm-slim bash -c `
    "apt-get update -qq && apt-get install -y -qq --no-install-recommends osmium-tool >/dev/null && osmium extract -b $Bbox /data/western-zone-latest.osm.pbf -O -o /data/mumbai-latest.osm.pbf"
if ($LASTEXITCODE -ne 0) { throw "osmium extract failed" }

Write-Host "==> Running osrm-extract (car profile)..."
docker run --rm -v "${OutDir}:/data" $OsrmImage `
    osrm-extract -p /opt/car.lua /data/mumbai-latest.osm.pbf
if ($LASTEXITCODE -ne 0) { throw "osrm-extract failed" }

Write-Host "==> Running osrm-partition (MLD)..."
docker run --rm -v "${OutDir}:/data" $OsrmImage `
    osrm-partition /data/mumbai-latest.osrm
if ($LASTEXITCODE -ne 0) { throw "osrm-partition failed" }

Write-Host "==> Running osrm-customize (MLD)..."
docker run --rm -v "${OutDir}:/data" $OsrmImage `
    osrm-customize /data/mumbai-latest.osrm
if ($LASTEXITCODE -ne 0) { throw "osrm-customize failed" }

Write-Host "==> Removing raw PBFs..."
Remove-Item -Force -ErrorAction SilentlyContinue $PbfPath, (Join-Path $OutDir "mumbai-latest.osm.pbf")

Write-Host "==> Processed OSRM files in ${OutDir}:"
Get-ChildItem (Join-Path $OutDir "mumbai-latest.osrm*") | Select-Object Name, @{N="SizeMB";E={[math]::Round($_.Length/1MB, 1)}}
