# syntax=docker/dockerfile:1

# ---- base: shared runtime (openssl is required by Prisma's schema engine, used by migrate) ----
FROM node:24-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# ---- deps: all dependencies, cached on lockfile ----
# Runs as the `node` user (uid 1000) so files created in bind mounts
# (e.g. new Prisma migrations) are owned by you on the host, not root.
FROM base AS deps
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# ---- dev: hot reload; src/ and prisma/ are bind-mounted by compose ----
# The client is generated into src/generated/prisma, which the src/ bind mount
# hides, so it is (re)generated at start-up rather than at build time.
FROM deps AS dev
ENV NODE_ENV=development
COPY --chown=node:node prisma.config.ts tsconfig.json ./
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node src ./src
EXPOSE 4000
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]

# ---- build: compile TypeScript ----
# The generated client (src/generated/prisma) is TypeScript, compiled into dist/.
FROM deps AS build
COPY --chown=node:node prisma.config.ts tsconfig.json ./
COPY --chown=node:node prisma ./prisma
COPY --chown=node:node src ./src
RUN npx prisma generate
RUN npm run build

# ---- prod: production deps only, non-root ----
FROM base AS prod
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
# The prisma CLI stays for `migrate deploy`; the client is already in dist/.
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY --from=build /app/dist ./dist
USER node
EXPOSE 4000
# exec so node is PID 1 and receives SIGTERM
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/index.js"]
