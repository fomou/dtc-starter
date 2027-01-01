#!/bin/sh
set -eu

cd /server

lock_hash="$(sha256sum pnpm-lock.yaml | awk '{print $1}')"
stamp="/server/node_modules/.docker-lock-sha"

modules_resolve() {
  node <<'EOF'
const fs = require("fs")
const { createRequire } = require("module")

try {
  const cliPath = "/server/apps/backend/node_modules/@medusajs/cli/cli.js"
  if (!fs.existsSync(cliPath)) {
    process.exit(1)
  }

  const cliRequire = createRequire(fs.realpathSync(cliPath))
  cliRequire.resolve("dotenv")
  cliRequire.resolve("ts-node")

  if (fs.existsSync("/server/apps/storefront/package.json")) {
    createRequire("/server/apps/storefront/package.json").resolve("next")
  }
} catch {
  process.exit(1)
}
EOF
}

if modules_resolve; then
  if [ -f "$stamp" ] && [ "$(cat "$stamp")" = "$lock_hash" ]; then
    exit 0
  fi
  if [ ! -f "$stamp" ]; then
    mkdir -p /server/node_modules
    printf '%s\n' "$lock_hash" > "$stamp"
    exit 0
  fi
fi

echo "Workspace dependencies are missing or incomplete. Installing with pnpm..."
CI=true pnpm install --frozen-lockfile --store-dir /server/node_modules/.pnpm-store

if ! modules_resolve; then
  echo "Medusa CLI still cannot resolve dotenv and ts-node after pnpm install."
  exit 1
fi

printf '%s\n' "$lock_hash" > "$stamp"
