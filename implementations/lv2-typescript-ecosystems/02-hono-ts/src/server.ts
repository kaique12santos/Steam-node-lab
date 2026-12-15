import { serve } from '@hono/node-server';
import { app } from './app.js';

const PORT = Number(process.env.PORT ?? 3000);

serve(
  {
    fetch: app.fetch,
    port: PORT,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(`[lv2/02-hono-ts] Servidor rodando em http://0.0.0.0:${info.port}`);
  }
);