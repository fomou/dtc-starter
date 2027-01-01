# syntax=docker/dockerfile:1

FROM node:22.23.4-bookworm-slim AS build

WORKDIR /server

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@10.11.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .npmrc ./
COPY apps/backend/package.json ./apps/backend/
COPY apps/storefront/package.json ./apps/storefront/

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm --filter @dtc/backend build

FROM node:22.23.4-bookworm-slim AS runtime

WORKDIR /server

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && npm install -g pnpm@10.11.1 \
  && groupadd --system --gid 1001 medusa \
  && useradd --system --uid 1001 --gid medusa --create-home --home-dir /home/medusa medusa

COPY --from=build --chown=1001:1001 /server /server

USER medusa
WORKDIR /server/apps/backend

ENV NODE_ENV=production
EXPOSE 9000

CMD ["sh", "-c", "pnpm medusa db:migrate && pnpm medusa start"]
