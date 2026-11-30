@echo off
title Trap Nation Desktop Master Edition
cd /d "%~dp0"
echo ========================================================
echo   TRAP NATION VISUALIZER - EDICION DE ESCRITORIO
echo ========================================================
echo   - Aceleracion por hardware GPU (WebCodecs nativo)
echo   - Transmision directa a disco (Videos) sin limites de RAM
echo   - Sin lag ni congelamiento al 100%%
echo   - Control multimedia global en segundo plano
echo ========================================================
taskkill /f /im electron.exe >nul 2>&1
if exist "node_modules\electron\dist\electron.exe" (
    echo Iniciando Trap Nation Desktop...
    start "" "node_modules\electron\dist\electron.exe" .
    exit /b 0
) else if exist "node_modules\.bin\electron.cmd" (
    start "" "node_modules\.bin\electron.cmd" .
    exit /b 0
) else (
    call npm.cmd start
)
