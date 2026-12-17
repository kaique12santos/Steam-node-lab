import { Elysia } from 'elysia';
import { cartRoutes } from './routes/cart.ts';
import { checkoutRoutes } from './routes/checkout.ts';
import { gamesRoutes } from './routes/games.ts';
import { usersRoutes } from './routes/users.ts';

const PORT = Number(process.env.PORT ?? 3000);

const app = new Elysia()
  .onError({ as: 'global' }, ({ code, set }) => {
    if (code === 'VALIDATION' || code === 'PARSE') {
      set.status = 400;
      return { error: 'Invalid request payload or parameters' };
    }
    if (code === 'NOT_FOUND') {
      set.status = 404;
      return { error: 'Not found' };
    }
  })
  .get('/health', () => ({ status: 'ok' }))
  .use(gamesRoutes)
  .use(usersRoutes)
  .use(cartRoutes)
  .use(checkoutRoutes)
  .listen({ hostname: '0.0.0.0', port: PORT }, (server) => {
    console.log(
      `[lv3/03-bun-elysia] Servidor rodando em http://0.0.0.0:${server.port}`,
    );
  });

export type App = typeof app;
