#!/bin/sh
set -eu

cd /server
sh /server/docker/ensure-modules.sh

cd /server/apps/storefront

echo "Waiting for the Medusa backend..."
until node -e "fetch('http://backend:9000/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"; do
  sleep 2
done

if [ -z "${NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY:-}" ]; then
  echo "Waiting for the publishable API key..."
  until [ -s /server/.docker/publishable-key ]; do
    sleep 1
  done
  NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY="$(tr -d '[:space:]' < /server/.docker/publishable-key)"
  export NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
fi

echo "Starting Next.js storefront..."
exec pnpm dev
