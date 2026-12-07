#!/usr/bin/env bash
# One-command start for macOS.
#   Open Terminal, drag this file into the window (or type: bash start-mac.sh), press Return.
# The first run installs what is missing (Node.js, PostgreSQL), creates the database and demo data.
# Later runs just start the app. Press Control+C to stop it.
set -euo pipefail
cd "$(dirname "$0")"

say() { printf '\n\033[1;34m==> %s\033[0m\n' "$1"; }
fail() { printf '\n\033[1;31mProblem: %s\033[0m\n' "$1"; exit 1; }

# Homebrew lives in different places on Apple Silicon and Intel Macs.
for b in /opt/homebrew/bin /usr/local/bin; do [ -x "$b/brew" ] && eval "$("$b/brew" shellenv)" && break; done
# Postgres.app, if the user installed it that way.
[ -d /Applications/Postgres.app ] && export PATH="/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"

# ---- Node.js ----
need_node=true
if command -v node >/dev/null 2>&1; then
  [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] && need_node=false
fi
if $need_node; then
  if command -v brew >/dev/null 2>&1; then
    say "Installing Node.js (one time only)"
    brew install node
  else
    fail "Node.js 20 or newer is needed. Download the LTS installer from https://nodejs.org, install it, then run this script again."
  fi
fi

# ---- PostgreSQL ----
if ! command -v psql >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then
    say "Installing PostgreSQL (one time only)"
    brew install postgresql@16
    eval "$(brew shellenv)"
    export PATH="$(brew --prefix postgresql@16)/bin:$PATH"
  else
    fail "PostgreSQL is needed. Install Postgres.app from https://postgresapp.com (click Initialize), then run this script again."
  fi
fi
command -v brew >/dev/null 2>&1 && brew list postgresql@16 >/dev/null 2>&1 && export PATH="$(brew --prefix postgresql@16)/bin:$PATH"

if ! pg_isready -q -h localhost 2>/dev/null; then
  say "Starting PostgreSQL"
  if command -v brew >/dev/null 2>&1 && brew list postgresql@16 >/dev/null 2>&1; then
    brew services start postgresql@16 >/dev/null
  elif [ -d /Applications/Postgres.app ]; then
    open -a Postgres
  fi
  for _ in $(seq 1 20); do pg_isready -q -h localhost && break; sleep 1; done
  pg_isready -q -h localhost || fail "PostgreSQL did not start. If you use Postgres.app, open it and click Start, then run this script again."
fi

# ---- Database user and database (once) ----
admin_db() { psql -h localhost -d postgres -tAc "$1" 2>/dev/null || psql -h localhost -U postgres -d postgres -tAc "$1"; }
if [ "$(admin_db "SELECT 1 FROM pg_roles WHERE rolname='helpdesk'")" != "1" ]; then
  say "Creating the database user"
  admin_db "CREATE USER helpdesk WITH PASSWORD 'helpdesk'" >/dev/null
fi
if [ "$(admin_db "SELECT 1 FROM pg_database WHERE datname='helpdesk'")" != "1" ]; then
  say "Creating the database"
  admin_db "CREATE DATABASE helpdesk OWNER helpdesk" >/dev/null
fi

# ---- Settings file ----
if [ ! -f .env ]; then
  cp .env.example .env
  say "Created your .env settings file"
fi
# Port 5000 is used by AirPlay Receiver on macOS, so the API uses 5055.
if grep -q '^PORT=5000$' .env; then
  sed -i '' 's/^PORT=5000$/PORT=5055/' .env
fi

# ---- Packages (once) ----
if [ ! -d server/node_modules ] || [ ! -d client/node_modules ]; then
  say "Installing app packages (one time only, takes a minute)"
  npm run install-all
fi

# ---- Tables and demo data (safe to repeat) ----
say "Preparing the database"
npm run --silent db:setup
npm run --silent db:seed

# ---- Start ----
say "Starting the app. Your browser will open at http://localhost:5173  (press Control+C to stop)"
npm run --silent dev:server &
server_pid=$!
trap 'kill $server_pid 2>/dev/null' EXIT INT TERM
( sleep 4 && open http://localhost:5173 ) &
npm run --silent dev:client
