# syntax=docker/dockerfile:1

# ---- base: shared runtime (openssl is required by Prisma's query engine) ----
FROM node:24-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /app

# ---- deps: all dependencies, cached on lockfile ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- dev: hot reload; src/ and prisma/ are bind-mounted by compose ----
FROM deps AS dev
ENV NODE_ENV=development
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig.json ./
COPY src ./src
EXPOSE 4000
CMD ["sh", "-c", "npx prisma migrate deploy && npm run dev"]

# ---- build: compile TypeScript ----
FROM deps AS build
COPY prisma ./prisma
RUN npx prisma generate
COPY tsconfig.json ./
COPY src ./src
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
