# syntax=docker/dockerfile:1

# ---- base: shared runtime (openssl is required by Prisma's query engine) ----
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
FROM deps AS dev
ENV NODE_ENV=development
COPY --chown=node:node prisma ./prisma
RUN npx prisma generate
COPY --chown=node:node tsconfig.json ./
COPY --chown=node:node src ./src
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && npm run dev"]

# ---- build: compile TypeScript ----
FROM deps AS build
COPY --chown=node:node prisma ./prisma
RUN npx prisma generate
COPY --chown=node:node tsconfig.json ./
COPY --chown=node:node src ./src
RUN npm run build

# ---- prod: production deps only, non-root ----
FROM base AS prod
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY prisma ./prisma
RUN npx prisma generate
COPY --from=build /app/dist ./dist
USER node
EXPOSE 4000
# exec so node is PID 1 and receives SIGTERM
CMD ["sh", "-c", "npx prisma migrate deploy && exec node dist/index.js"]
