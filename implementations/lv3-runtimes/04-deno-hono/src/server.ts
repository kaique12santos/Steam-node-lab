import { Hono } from 'hono';
import { HttpError } from './errors.ts';
import { gamesRoutes } from './routes/games.ts';
import { usersRoutes } from './routes/users.ts';
import { cartRoutes } from './routes/cart.ts';
import { checkoutRoutes } from './routes/checkout.ts';

const PORT = Number(Deno.env.get('PORT')) || 3000;

const app = new Hono();

app.get('/health', (c) => {
  return c.json({ status: 'ok' });
});

app.route('/games', gamesRoutes);
app.route('/users', usersRoutes);
app.route('/users/:id/cart', cartRoutes);
app.route('/users/:id/checkout', checkoutRoutes);

app.notFound((c) => {
  return c.json({ error: 'Route not found' }, 404);
});

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json({ error: err.message }, err.statusCode);
  }

  console.error(err);
  return c.json({ error: 'Internal server error' }, 500);
});

Deno.serve(
  {
    port: PORT,
    hostname: '0.0.0.0',
    onListen: ({ port }) => {
      console.log(`[04-deno-hono] listening on http://localhost:${port}`);
    },
  },
  app.fetch
);
