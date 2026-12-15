FROM node:26-slim AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci 

COPY tsconfig.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:26-slim

WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci 

COPY --from=builder /app/dist ./dist

EXPOSE 3000
CMD ["node", "dist/main.js"]