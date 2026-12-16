# ══════════════════════════════════════════════════════════════════
# AI Job Portal — Dockerfile
# Multi-stage build for the Next.js App Router application.
#
# Build context: repository root (c:\...\AWS_Project)
# Build command: docker build -t ai-job-portal-web -f apps/web/Dockerfile .
#
# Requires next.config.ts to have: output: "standalone"
# The standalone output bundles only the files the server needs.
# ══════════════════════════════════════════════════════════════════

# ── Stage 1: Dependencies ────────────────────────────────────────
FROM node:22-alpine AS deps

WORKDIR /repo

# Copy workspace manifest files first for layer caching
COPY package.json package-lock.json ./
COPY apps/web/package.json ./apps/web/package.json

# Install production + dev dependencies (needed for Prisma generate)
RUN npm ci --workspace @ai-job-portal/web --ignore-scripts

# Generate Prisma client (targets linux-musl for Alpine)
COPY apps/web/prisma ./apps/web/prisma
RUN npx prisma generate --schema=./apps/web/prisma/schema.prisma

# ── Stage 2: Builder ─────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /repo

# Copy dependencies from the deps stage
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/web/node_modules ./apps/web/node_modules

# Copy source files
COPY apps/web ./apps/web
COPY package.json ./

# Set build-time env (no runtime secrets at build time)
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# Prisma: use production postgresql (actual URL is injected at runtime)
ENV DATABASE_URL=postgresql://placeholder:placeholder@localhost:5432/ai_job_portal

# Build the Next.js application
# next.config.ts MUST include: output: "standalone"
RUN npm run build --workspace @ai-job-portal/web

# ── Stage 3: Production runner ───────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

# Security: run as non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy only the standalone build output
COPY --from=builder /repo/apps/web/.next/standalone ./
COPY --from=builder /repo/apps/web/.next/static ./.next/static
COPY --from=builder /repo/apps/web/public ./public
# Prisma client (needed at runtime for DB calls)
COPY --from=deps /repo/apps/web/node_modules/.prisma ./node_modules/.prisma
COPY --from=deps /repo/apps/web/node_modules/@prisma ./node_modules/@prisma
COPY --from=deps /repo/apps/web/prisma ./prisma

# Set ownership
RUN chown -R nextjs:nodejs /app

USER nextjs

EXPOSE 3000

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Health check for ECS / ALB health checks
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/health || exit 1

# Next.js standalone server entrypoint
CMD ["node", "server.js"]
