@echo off
title Threads Insight Studio Official API
cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo.
  echo [Error] Node.js belum terpasang di komputer ini.
  echo Silakan download dan install Node.js LTS dari: https://nodejs.org/
  echo Setelah install, double-click ulang file ini.
  echo.
  pause
  exit /b 1
)

node scripts/launch-app.mjs
if %errorlevel% neq 0 (
  echo.
  echo Terjadi kendala saat menjalankan aplikasi. Lihat pesan di atas.
  pause
  exit /b 1
)
