@echo off
title *siete - Voz Unica (Gemini 3.8 TTS / ElevenLabs) + Renderizar Videos
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0ACTUALIZAR_VIDEOS_CON_TU_VOZ.ps1"
pause
