# syntax=docker/dockerfile:1

FROM node:22.23.4-bookworm-slim

WORKDIR /server

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates postgresql-client \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable \
  && corepack prepare pnpm@10.11.1 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .npmrc ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/storefront/package.json ./apps/storefront/

RUN pnpm install --frozen-lockfile

COPY . .

RUN chmod +x /server/start.sh /server/start-storefront.sh /server/docker/ensure-modules.sh

EXPOSE 9000 5173 8000

ENTRYPOINT ["./start.sh"]
