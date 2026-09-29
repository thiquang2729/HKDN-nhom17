# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim AS base
WORKDIR /workspace
RUN corepack enable

FROM base AS dependencies
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY apps/worker/package.json apps/worker/package.json
COPY apps/admin/package.json apps/admin/package.json
COPY apps/resident/package.json apps/resident/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/database/package.json packages/database/package.json
COPY packages/typescript-config/package.json packages/typescript-config/package.json
RUN pnpm install --frozen-lockfile

FROM dependencies AS build
ARG APP_NAME
COPY . .
RUN pnpm --filter "@hkdn/${APP_NAME}" build

FROM base AS runtime
ENV NODE_ENV=production
ARG APP_NAME
ENV APP_NAME=${APP_NAME}
COPY --from=build /workspace /workspace
EXPOSE 3000 3001 4000 4001
CMD ["sh", "-c", "case \"$APP_NAME\" in api|worker) node apps/$APP_NAME/dist/src/main.js ;; admin|resident) pnpm --filter @hkdn/$APP_NAME start ;; *) echo \"Unsupported APP_NAME: $APP_NAME\" >&2; exit 1 ;; esac"]
