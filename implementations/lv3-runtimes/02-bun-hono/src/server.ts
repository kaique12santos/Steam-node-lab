import { app } from './app.js';

const PORT = Number(process.env.PORT ?? 3000);

const server = Bun.serve({
  hostname: '0.0.0.0',
  port: PORT,
  fetch: app.fetch,
});

console.log(`[lv3/02-bun-hono] Servidor rodando em http://0.0.0.0:${server.port}`);
