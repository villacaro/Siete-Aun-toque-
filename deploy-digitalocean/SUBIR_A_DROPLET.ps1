param(
  [string]$DropletIp = "",
  [string]$SshUser   = "root",
  [string]$RemoteDir = "/var/www/siete-a-un-toque",
  [int]$Port         = 3077
)

$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$root = Split-Path -Parent $PSScriptRoot

Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "  *siete (A un toque) - Despliegue en Carpeta Separada a DigitalOcean" -ForegroundColor Yellow
Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host ""

if (-not (Get-Command ssh -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: No se encontro ssh.exe en Windows." -ForegroundColor Red
  exit 1
}

if ([string]::IsNullOrWhiteSpace($DropletIp)) {
  $DropletIp = (Read-Host "IP de tu Droplet DigitalOcean").Trim()
}
if ([string]::IsNullOrWhiteSpace($DropletIp)) {
  Write-Host "Cancelado: se requiere la IP del Droplet." -ForegroundColor Red
  exit 1
}

$sshTarget = "${SshUser}@${DropletIp}"
$tmpTar = Join-Path $env:TEMP "siete_a_un_toque_deploy.tar.gz"

Write-Host "Destino:  $sshTarget" -ForegroundColor Cyan
Write-Host "Carpeta:  $RemoteDir (carpeta separada, sin tocar tus otros proyectos)" -ForegroundColor Cyan
Write-Host "Puerto:   $Port" -ForegroundColor Cyan
Write-Host ""

Write-Host "[1/3] Empaquetando proyecto completo (server.js, demo/, docs/, package.json)..." -ForegroundColor Cyan
if (Test-Path $tmpTar) { Remove-Item $tmpTar -Force }
Push-Location $root
& tar.exe -czf $tmpTar server.js package.json demo docs
Pop-Location
if (-not (Test-Path $tmpTar)) {
  Write-Host "ERROR: No se pudo crear el paquete tar.gz." -ForegroundColor Red
  exit 1
}
$sizeMb = [math]::Round((Get-Item $tmpTar).Length / 1MB, 1)
Write-Host "  Paquete listo: $sizeMb MB" -ForegroundColor Green

Write-Host "`n[2/3] Subiendo paquete al Droplet (ingresa tu contrasena SSH cuando te la pida)..." -ForegroundColor Cyan
& scp -o StrictHostKeyChecking=accept-new $tmpTar "${sshTarget}:/tmp/siete_a_un_toque_deploy.tar.gz"
if ($LASTEXITCODE -ne 0) {
  Write-Host "ERROR subiendo archivos por SCP. Verifica la IP o contrasena SSH." -ForegroundColor Red
  exit 1
}

Write-Host "`n[3/3] Instalando en carpeta separada $RemoteDir y arrancando servicio 24/7..." -ForegroundColor Cyan
Write-Host "  (Ingresa tu contrasena SSH una ultima vez)" -ForegroundColor Yellow

$remoteScript = @"
set -e
mkdir -p '$RemoteDir'
tar -xzf /tmp/siete_a_un_toque_deploy.tar.gz -C '$RemoteDir'
rm -f /tmp/siete_a_un_toque_deploy.tar.gz

if ! command -v node >/dev/null 2>&1; then
  echo 'Instalando Node.js 20 LTS...'
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

NODE_BIN=`$(command -v node)
echo "Usando Node en: `$NODE_BIN"

cat > /etc/systemd/system/siete-a-un-toque.service <<EOF
[Unit]
Description=AsteriscoSiete (*siete) Kiosco POS & App Movil
After=network.target

[Service]
Type=simple
WorkingDirectory=$RemoteDir
Environment=PORT=$Port
Environment=HOST=0.0.0.0
ExecStart=`$NODE_BIN $RemoteDir/server.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable siete-a-un-toque
systemctl restart siete-a-un-toque

if command -v ufw >/dev/null 2>&1; then
  ufw allow $Port/tcp >/dev/null 2>&1 || true
fi

sleep 2
curl -fsS http://127.0.0.1:$Port/health && echo ""
echo "SERVICIO_SIETE_ACTIVO_OK"
"@

$remoteScriptUnix = $remoteScript -replace "`r`n", "`n"
& ssh -o StrictHostKeyChecking=accept-new $sshTarget $remoteScriptUnix
Remove-Item $tmpTar -Force -ErrorAction SilentlyContinue

if ($LASTEXITCODE -eq 0) {
  Write-Host "`n========================================================================" -ForegroundColor Green
  Write-Host "  LISTO! *siete ACTIVO 24/7 EN TU DROPLET DIGITALOCEAN!" -ForegroundColor Green
  Write-Host "========================================================================" -ForegroundColor Green
  Write-Host "  Carpeta separada: $RemoteDir" -ForegroundColor Cyan
  Write-Host "  Kiosco POS:       http://${DropletIp}:${Port}/" -ForegroundColor Yellow
  Write-Host "  App Movil:        http://${DropletIp}:${Port}/movil" -ForegroundColor Yellow
  Write-Host "  Video Oficial:    http://${DropletIp}:${Port}/docs/Video_Explicativo_AsteriscoSiete.html" -ForegroundColor Yellow
  Write-Host "  Inversionistas:   http://${DropletIp}:${Port}/docs/Presentacion_Inversionistas_AsteriscoSiete.html" -ForegroundColor Yellow
  Write-Host ""
} else {
  Write-Host "`nHubo un error configurando el servidor. Revisa el mensaje arriba." -ForegroundColor Red
}
