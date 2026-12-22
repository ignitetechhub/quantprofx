FROM node:22-slim
WORKDIR /app

# pnpm
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

# Workspace manifests first for layer caching
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml tsconfig.base.json ./
COPY apps/server/package.json apps/server/package.json
COPY packages/core/package.json packages/core/package.json

RUN pnpm install --frozen-lockfile --filter server...

# Source
COPY packages/core packages/core
COPY apps/server apps/server

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

WORKDIR /app/apps/server
CMD ["pnpm", "start:prod"]
