# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base
WORKDIR /workspace
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/resident/package.json apps/resident/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json
RUN pnpm install --frozen-lockfile

FROM dependencies AS build
ARG APP_NAME
ARG NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
ARG NEXT_BASE_PATH=
ARG NEXT_PUBLIC_AUTH_WEB_ORIGIN=http://localhost:3000
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV NEXT_BASE_PATH=${NEXT_BASE_PATH}
ENV NEXT_PUBLIC_AUTH_WEB_ORIGIN=${NEXT_PUBLIC_AUTH_WEB_ORIGIN}
COPY . .
RUN pnpm --filter "@hkdn/${APP_NAME}..." build

FROM base AS runtime
ENV NODE_ENV=production
ARG APP_NAME
ARG NEXT_BASE_PATH=
ENV APP_NAME=${APP_NAME}
ENV NEXT_BASE_PATH=${NEXT_BASE_PATH}
COPY --from=build /workspace /workspace
EXPOSE 3000 3001 3002 4000 4001
CMD ["sh", "-c", "case \"$APP_NAME\" in api|worker) node apps/$APP_NAME/dist/src/main.js ;; admin|resident|web) pnpm --filter @hkdn/$APP_NAME start ;; *) echo \"Unsupported APP_NAME: $APP_NAME\" >&2; exit 1 ;; esac"]
