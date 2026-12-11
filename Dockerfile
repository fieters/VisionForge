# ─── VisionForge 部署方案 B ───
# 多阶段构建：monorepo → 产物 → 运行
# 运行时用 supervisord 同时拉起 api + worker（BullMQ 需要 Redis）

# ===== 阶段 1: 依赖安装 =====
FROM node:22-slim AS deps
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ curl \
    && rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json ./packages/contracts/
COPY packages/core/package.json ./packages/core/
COPY packages/providers/package.json ./packages/providers/
COPY packages/agent/package.json ./packages/agent/
COPY packages/jobs/package.json ./packages/jobs/
COPY packages/ecom-suite/package.json ./packages/ecom-suite/
COPY packages/ecom-suite-forge/package.json ./packages/ecom-suite-forge/
COPY packages/ecom-skill/package.json ./packages/ecom-skill/
COPY apps/api/package.json ./apps/api/
COPY apps/worker/package.json ./apps/worker/
COPY apps/web/package.json ./apps/web/
RUN corepack enable && pnpm install --frozen-lockfile

# ===== 阶段 2: 构建 =====
FROM deps AS builder
WORKDIR /app
COPY . .
RUN pnpm -r build \
    && pnpm install --prod --frozen-lockfile --ignore-scripts

# ===== 阶段 3: 运行 =====
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV DATA_DIR=/app/data
ENV REDIS_URL=redis://redis:6379
ENV API_PORT=8787

# supervisord 同时拉起 api + worker
RUN apt-get update && apt-get install -y --no-install-recommends supervisor tini \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/apps/api/openapi.yaml ./apps/api/openapi.yaml
COPY --from=builder /app/apps/worker/dist ./apps/worker/dist
COPY --from=builder /app/apps/worker/package.json ./apps/worker/package.json
COPY --from=builder /app/apps/worker/node_modules ./apps/worker/node_modules
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# supervisord 配置
RUN mkdir -p /var/log/supervisor /app/data /app/data/assets /app/data/outputs
COPY <<EOF /etc/supervisor/conf.d/visionforge.conf
[program:api]
command=node apps/api/dist/index.js
directory=/app
autostart=true
autorestart=true
stopsignal=SIGTERM
stdout_logfile=/var/log/supervisor/api.log
stderr_logfile=/var/log/supervisor/api.err.log
stdout_logfile_maxbytes=10MB
user=root

[program:worker]
command=node apps/worker/dist/worker.js
directory=/app
autostart=true
autorestart=true
stopsignal=SIGTERM
stdout_logfile=/var/log/supervisor/worker.log
stderr_logfile=/var/log/supervisor/worker.err.log
stdout_logfile_maxbytes=10MB
user=root
environment=NODE_ENV="production"
EOF

# 健康检查
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD curl -f http://127.0.0.1:8787/api/v1/projects || exit 1

EXPOSE 8787
VOLUME ["/app/data"]

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/supervisord.conf"]
