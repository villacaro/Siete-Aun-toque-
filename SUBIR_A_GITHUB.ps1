$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$root   = $PSScriptRoot
$remote = "https://github.com/villacaro/Siete-Aun-toque-.git"

Set-Location -LiteralPath $root

Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "  *siete (A un toque) - Subida Automatica a GitHub" -ForegroundColor Yellow
Write-Host "========================================================================" -ForegroundColor Magenta
Write-Host "Carpeta: $root"
Write-Host "Destino: $remote"
Write-Host ""

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: Git no esta instalado en esta PC. Descargalo en https://git-scm.com/download/win" -ForegroundColor Red
  exit 1
}

# 1. Inicializar repositorio si no existe .git
if (-not (Test-Path (Join-Path $root ".git"))) {
  Write-Host "[1/5] Inicializando repositorio Git..." -ForegroundColor Cyan
  & git init
} else {
  Write-Host "[1/5] Repositorio Git ya inicializado." -ForegroundColor Green
}

# Configurar identidad local solo si no existe una global/local
$uName  = (& git config user.name 2>$null)
$uEmail = (& git config user.email 2>$null)
if ([string]::IsNullOrWhiteSpace($uName))  { & git config user.name  "villacaro" }
if ([string]::IsNullOrWhiteSpace($uEmail)) { & git config user.email "villacaro@users.noreply.github.com" }

# 2. Rama main + remoto origin
Write-Host "[2/5] Configurando rama main y remoto origin..." -ForegroundColor Cyan
& git branch -M main
$existingOrigin = (& git remote get-url origin 2>$null)
if ($existingOrigin) {
  & git remote set-url origin $remote
} else {
  & git remote add origin $remote
}

# 3. Agregar archivos respetando .gitignore
Write-Host "[3/5] Agregando archivos del proyecto (respetando .gitignore)..." -ForegroundColor Cyan
& git add -A

# 4. Commit
Write-Host "[4/5] Creando commit..." -ForegroundColor Cyan
$statusOut = (& git status --porcelain)
if (-not [string]::IsNullOrWhiteSpace($statusOut)) {
  & git commit -m "feat: plataforma completa *siete (Kiosco POS, App Movil 24 Estados, Videos Voz Oficial y Documentacion)"
} else {
  Write-Host "  Sin cambios nuevos pendientes de commit." -ForegroundColor DarkGray
}

# 5. Push a GitHub
Write-Host "[5/5] Subiendo a $remote ..." -ForegroundColor Cyan
Write-Host "  (Si GitHub te pide iniciar sesion, completa el inicio de sesion en la ventana emergente)" -ForegroundColor Yellow
& git push -u origin main
if ($LASTEXITCODE -ne 0) {
  Write-Host "`nEl repositorio remoto ya tenia archivos iniciales. Integrando cambios remotos (--rebase) y reintentando push..." -ForegroundColor Yellow
  & git pull --rebase origin main --allow-unrelated-histories
  & git push -u origin main
}

if ($LASTEXITCODE -eq 0) {
  Write-Host "`n========================================================================" -ForegroundColor Green
  Write-Host "  LISTO! Repositorio subido exitosamente a:" -ForegroundColor Green
  Write-Host "  https://github.com/villacaro/Siete-Aun-toque-" -ForegroundColor Yellow
  Write-Host "========================================================================" -ForegroundColor Green
} else {
  Write-Host "`nNo se pudo completar el push. Revisa el mensaje de Git arriba." -ForegroundColor Red
  exit 1
}
