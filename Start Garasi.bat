@echo off
setlocal
cd /d "%~dp0"
title Garasi - Personal Garage

echo.
echo   Garasi - Personal Garage
echo   ------------------------

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Node.js is not installed.
  echo   Install the LTS version from https://nodejs.org, then run this file again.
  echo.
  start "" "https://nodejs.org/en/download"
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo.
  echo   Your Node.js is too old. Garasi needs Node.js 22.13 or newer.
  echo   Install the current LTS from https://nodejs.org, then run this file again.
  echo.
  start "" "https://nodejs.org/en/download"
  pause
  exit /b 1
)

if not exist "node_modules\vite\package.json" (
  echo   First run: installing dependencies. This can take a minute...
  call npm install --no-audit --no-fund --loglevel=error
  if errorlevel 1 goto :fail
)

echo   Building the app...
call npm run build:local --silent >nul 2>nul
if errorlevel 1 (
  echo   Build failed, reinstalling dependencies and retrying...
  call npm install --no-audit --no-fund --loglevel=error
  if errorlevel 1 goto :fail
  call npm run build:local
  if errorlevel 1 goto :fail
)

node --no-warnings server\server.mjs --open
if errorlevel 1 goto :fail
exit /b 0

:fail
echo.
echo   Something went wrong. See the messages above.
pause
exit /b 1
