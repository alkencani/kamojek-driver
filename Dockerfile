# KamOjek — Single-Service Production Image (Web Vite + Express API)
# Node 22 LTS (Debian slim for full compatibility with Vite 8 / Rolldown / Tailwind v4)

FROM node:22-slim AS builder

WORKDIR /app

# Install full dependencies (dev + runtime) cleanly
COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

# Copy source files and build frontend (dist/) + server bundle (dist-server/index.js)
COPY . .
RUN npm run build:prod


FROM node:22-slim AS runner

WORKDIR /app

ENV NODE_ENV=production

# Install production-only dependencies
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force

# Copy built frontend static assets and bundled Express server
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/dist-server ./dist-server

USER node

# Railway dynamically assigns PORT; server listens on 0.0.0.0 and process.env.PORT
EXPOSE 3000

CMD ["node", "dist-server/index.js"]
