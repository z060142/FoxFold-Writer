@echo off
REM FoxFold Writer launcher (Windows)
REM Per CLAUDE.md: no emoji in batch scripts to avoid encoding issues.

setlocal
cd /d "%~dp0"

if not exist node_modules (
  echo [FoxFold] Installing dependencies (first run only) ...
  call npm install
  if errorlevel 1 (
    echo [FoxFold] npm install failed.
    pause
    exit /b 1
  )
)

echo [FoxFold] Starting dev server at http://localhost:5173
call npm run dev
