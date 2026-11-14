@echo off
setlocal
title Axes Agent Desktop Companion
echo ========================================================
echo   Axes Agent Desktop Companion
echo   Local Autonomous Execution Engine for AxesHub
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js is required to run Axes Agent Companion.
  echo Please install Node.js from https://nodejs.org
  pause
  exit /b 1
)

cd /d "%~dp0"
echo Launching Axes Agent Companion GUI...
start "" http://127.0.0.1:47820
node dist/gui.js
pause
