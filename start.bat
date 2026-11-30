@echo off
title Trap Nation Desktop Launcher
cd /d "%~dp0"

:: Si habia un proceso previo bloqueando en segundo plano, limpiarlo
taskkill /f /im electron.exe >nul 2>&1

if exist "node_modules\electron\dist\electron.exe" (
    start "" "node_modules\electron\dist\electron.exe" .
    exit /b 0
) else if exist "node_modules\.bin\electron.cmd" (
    start "" "node_modules\.bin\electron.cmd" .
    exit /b 0
) else (
    call Iniciar-Trap-Nation-Desktop.bat
)
