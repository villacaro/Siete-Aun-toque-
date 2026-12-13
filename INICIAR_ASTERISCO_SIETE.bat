@echo off
title AsteriscoSiete (*siete) - Servidor Local y Tunel Publico
cd /d "%~dp0"
echo ============================================================
echo   *siete (AsteriscoSiete) - Iniciando Servidor Local (3077)
echo ============================================================
start "Servidor *siete (3077)" powershell.exe -NoProfile -ExecutionPolicy Bypass -NoExit -File "%~dp0demo\server.ps1" -Port 3077
timeout /t 2 /nobreak >nul
start "" "http://localhost:3077/movil"
start "" "http://localhost:3077/"
echo.
echo Listo! Abriendo App Movil y Kiosco POS en tu navegador...
echo   App Movil:  http://localhost:3077/movil
echo   Kiosco POS: http://localhost:3077/
echo   Videos:     http://localhost:3077/docs/Video_Explicativo_AsteriscoSiete.html
echo.
if exist "C:\Users\villa\.gemini\antigravity\brain\495b845d-baa3-4f7f-b5d0-106b616669b1\scratch\cloudflared.exe" (
  echo Iniciando Tunel Publico HTTPS (Cloudflare)...
  "C:\Users\villa\.gemini\antigravity\brain\495b845d-baa3-4f7f-b5d0-106b616669b1\scratch\cloudflared.exe" tunnel --url http://127.0.0.1:3077 --no-autoupdate
)
pause
