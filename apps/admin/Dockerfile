# syntax=docker/dockerfile:1
# Multi-stage non-root Angular Admin Portal image (build context: repo root)

FROM node:22-alpine AS builder

RUN corepack enable

WORKDIR /workspace

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY packages/types ./packages/types
COPY packages/typescript-config ./packages/typescript-config
COPY apps/admin ./apps/admin

RUN pnpm install --frozen-lockfile --filter admin... \
    && pnpm --filter admin build

FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

COPY --chown=101:101 apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=101:101 /workspace/apps/admin/dist/admin/browser /usr/share/nginx/html

USER 101:101

EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- "http://127.0.0.1:8080/health" >/dev/null 2>&1 || exit 1
