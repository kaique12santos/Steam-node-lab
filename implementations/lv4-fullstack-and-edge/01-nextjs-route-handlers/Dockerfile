FROM node:26-slim AS builder

WORKDIR /app

ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY next.config.mjs tsconfig.json ./
COPY src ./src

RUN npm run build

FROM node:26-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV DATABASE_PATH=/data/steam.db

COPY --from=builder --chown=node:node /app/.next/standalone ./

EXPOSE 3000

USER node

CMD ["node", "server.js"]
