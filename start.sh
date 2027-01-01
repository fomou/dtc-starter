#!/bin/sh
set -eu

cd /server
sh /server/docker/ensure-modules.sh

cd /server/apps/backend

echo "Waiting for PostgreSQL..."
until pg_isready -h postgres -p 5432 -U postgres -d medusa-store >/dev/null 2>&1; do
  sleep 1
done

echo "Running database migrations..."
pnpm medusa db:migrate

mkdir -p /server/.docker

echo "Resolving the storefront publishable API key..."
KEY="$(psql "$DATABASE_URL" -tAc "SELECT token FROM api_key WHERE type = 'publishable' AND deleted_at IS NULL AND revoked_at IS NULL ORDER BY created_at ASC LIMIT 1" | tr -d '[:space:]')"

if [ -z "$KEY" ]; then
  echo "No publishable API key found after migrations."
  exit 1
fi

printf '%s\n' "$KEY" > /server/.docker/publishable-key

if [ "${MEDUSA_CREATE_ADMIN:-true}" = "true" ]; then
  echo "Ensuring the local admin user exists..."
  pnpm medusa user -e "${MEDUSA_ADMIN_EMAIL:-admin@test.com}" -p "${MEDUSA_ADMIN_PASSWORD:-supersecret}" || true
fi

echo "Starting Medusa development server..."
exec pnpm dev
