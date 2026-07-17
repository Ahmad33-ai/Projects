#!/usr/bin/env bash
# ============================================================
# start.sh — YTube startup script
# ============================================================
# This script automates everything needed to run the app:
# 1. Checks that Node.js is installed
# 2. Installs backend dependencies (npm install)
# 3. Creates a .env file if one doesn't exist
# 4. Downloads yt-dlp (for video downloads)
# 5. Kills any old server running on the same port
# 6. Starts the backend server
#
# USAGE:
#   ./start.sh
#
# You can set the port with: PORT=8080 ./start.sh
# ============================================================

# set -e means: exit immediately if any command fails
set -e

# ROOT = the directory where this script is located
ROOT="$(cd "$(dirname "$0")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
PORT="${PORT:-3000}"    # Use PORT env var, or default to 3000

echo "=== YTube - Starting up ==="

# ---- Step 1: Check Node.js ----
# Node.js is required to run the server.
# If it's not installed, show a helpful message and exit.
if ! command -v node &>/dev/null; then
  echo "Node.js is required. Install it first:"
  echo "  https://nodejs.org/"
  exit 1
fi
echo "[OK] Node.js $(node -v)"

# ---- Step 2: Install dependencies ----
# Check if node_modules exists (meaning deps are already installed).
# If not, run npm install to download them.
if [ ! -d "$BACKEND/node_modules" ]; then
  echo "Installing backend dependencies..."
  cd "$BACKEND" && npm install
else
  echo "[OK] Backend dependencies installed"
fi

# ---- Step 3: Create .env file ----
# .env stores configuration like the YouTube API key.
# If it doesn't exist, create a template file.
if [ ! -f "$BACKEND/.env" ]; then
  echo "Creating .env file... (add your YOUTUBE_API_KEY later if needed)"
  echo '# Get your free API key at https://console.cloud.google.com/apis/library/youtube.googleapis.com' > "$BACKEND/.env"
  echo 'YOUTUBE_API_KEY=' >> "$BACKEND/.env"
fi

# ---- Step 4: Install/update yt-dlp ----
# yt-dlp is a command-line tool for downloading YouTube videos.
# If it's not installed at YT_DLP_PATH or the default location,
# download it from GitHub.
YT_DLP="${YT_DLP_PATH:-$HOME/.local/bin/yt-dlp}"
if [ ! -f "$YT_DLP" ]; then
  echo "Downloading yt-dlp..."
  mkdir -p "$(dirname "$YT_DLP")"
  curl -sL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o "$YT_DLP"
  chmod +x "$YT_DLP"
fi
echo "[OK] yt-dlp $(yt-dlp --version 2>/dev/null || echo 'installed')"

# ---- Step 5: Install JS runtimes for yt-dlp ----
# yt-dlp needs JavaScript runtimes to process some videos.
"$YT_DLP" --install-js-runtimes 2>/dev/null || true

# ---- Step 6: Kill any old server on the same port ----
# If there's already a server running on our port, stop it.
# This prevents "port already in use" errors.
OLD_PID=$(ss -tlnp 2>/dev/null | grep ":$PORT " | grep -oP 'pid=\K[0-9]+' || true)
if [ -n "$OLD_PID" ]; then
  echo "Stopping old server (PID $OLD_PID)..."
  kill "$OLD_PID" 2>/dev/null || true
  sleep 1
fi

# ---- Step 7: Start the server ----
echo ""
echo "=== Starting YTube at http://localhost:$PORT ==="
echo ""
cd "$BACKEND" && node server.js
