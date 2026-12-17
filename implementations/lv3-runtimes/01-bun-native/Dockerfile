FROM oven/bun:1-slim

WORKDIR /app
ENV NODE_ENV=production

COPY package.json ./
COPY src ./src

EXPOSE 3000
CMD ["bun", "src/server.ts"]
