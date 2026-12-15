import { Hono } from 'hono';
import { gamesRoutes } from './routes/games.js';
import { usersRoutes } from './routes/users.js';
import { cartRoutes } from './routes/cart.js';
import { checkoutRoutes } from './routes/checkout.js';

export const app = new Hono();

app.get('/health', (c) => {
  return c.json({ status: 'ok' }, 200);
});

app.route('/', gamesRoutes);
app.route('/', usersRoutes);
app.route('/', cartRoutes);
app.route('/', checkoutRoutes);