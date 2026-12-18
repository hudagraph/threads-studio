#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo ""
  echo "[Error] Node.js belum terpasang di Mac ini."
  echo "Silakan download dan install Node.js LTS dari: https://nodejs.org/"
  echo ""
  read -r -p "Tekan Enter untuk menutup..."
  exit 1
fi

node scripts/launch-app.mjs
