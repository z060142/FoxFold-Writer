#!/usr/bin/env bash
# FoxFold Writer launcher (macOS / Linux)

set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "[FoxFold] Installing dependencies (first run only)..."
  npm install
fi

echo "[FoxFold] Starting dev server at http://localhost:5173"
exec npm run dev
