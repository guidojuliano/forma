param(
  [Parameter(Mandatory = $true)]
  [string]$ServerIp,
  [string]$User = "root",
  [int]$Port = 22,
  [string]$RemoteDir = "/opt/forma"
)

$ErrorActionPreference = "Stop"

Write-Host "==> Empaquetando forma..." -ForegroundColor Yellow
$tmpArchive = Join-Path $env:TEMP "forma-release.tar.gz"
if (Test-Path $tmpArchive) { Remove-Item $tmpArchive -Force }

tar -czf $tmpArchive `
  --exclude="node_modules" `
  --exclude="dist" `
  --exclude="dist-server" `
  --exclude="data" `
  --exclude=".git" `
  --exclude=".env" `
  --exclude=".env.local" `
  --exclude=".env.production" `
  .

Write-Host "==> Subiendo paquete a ${User}@${ServerIp}:${RemoteDir} (puerto ${Port})..." -ForegroundColor Yellow
ssh -p $Port "${User}@${ServerIp}" "mkdir -p ${RemoteDir}"
scp -P $Port $tmpArchive "${User}@${ServerIp}:${RemoteDir}/forma-release.tar.gz"

Write-Host "==> Descomprimiendo y levantando contenedores en el VPS..." -ForegroundColor Yellow
$remoteCmd = @"
set -e
cd ${RemoteDir}
tar -xzf forma-release.tar.gz
rm -f forma-release.tar.gz
bash deploy/setup-vps.sh
if [ ! -f .env ]; then
  echo 'ATENCION: Falta crear /opt/forma/.env (copia .env.production.example y completa tus claves).'
  exit 2
fi
docker compose up -d --build
docker compose ps
"@

ssh -p $Port "${User}@${ServerIp}" $remoteCmd
Remove-Item $tmpArchive -Force -ErrorAction SilentlyContinue
Write-Host "==> Deploy finalizado." -ForegroundColor Green
