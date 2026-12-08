# Mosaic production image skeleton (docs/11 §2.1).
# Multi-stage: deps + build in the builder, slim Node runtime. Multi-arch
# (linux/amd64, linux/arm64) builds from this one Dockerfile.
#
# Week-1 skeleton: the runtime layout (compiled output, production
# node_modules, bundling vs. workspace links) is finalised in week 19
# (docs/12 UD-17), which also decides node:22-slim vs. a distroless base.

FROM node:22-slim AS builder

WORKDIR /app

# Manifests first so dependency install is cacheable.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/ apps/
COPY packages/ packages/
COPY plugins/ templates/ ./

RUN npm install -g pnpm@9.15.9 \
  && pnpm install --frozen-lockfile

COPY . .
RUN pnpm build

FROM node:22-slim AS runtime

# Non-root runtime user (docs/11 §2.1).
RUN useradd --uid 10001 --create-home --shell /usr/sbin/nologin appuser

WORKDIR /app

# No package manager, shell utilities or build tools in the runtime stage.
# Compiled server output; the full runtime dependency layout lands in week 19.
COPY --from=builder /app/apps/server/dist ./dist

# Writable data volume; everything else stays read-only at run time.
RUN mkdir -p /data \
  && chown -R appuser:appuser /app /data

USER appuser

ENV NODE_ENV=production \
  MOSAIC_DATA_DIR=/data \
  MOSAIC_PUBLIC_URL=https://mosaic.example \
  MOSAIC_SANDBOX_ORIGIN=https://mosaic-modules.example

EXPOSE 3000

# /readyz health check; node is the only binary guaranteed present in slim.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/readyz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/index.js"]
