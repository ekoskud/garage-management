@echo off
setlocal
cd /d "%~dp0"
title Garasi - Reset PIN

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Install it from https://nodejs.org
  pause
  exit /b 1
)

echo.
echo   Close the Garasi window first if it is open.
node --no-warnings server\reset-pin.mjs
pause
