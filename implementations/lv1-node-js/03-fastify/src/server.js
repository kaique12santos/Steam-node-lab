import Fastify from 'fastify';
import { HttpError } from './errors.js';
import { gamesRoutes } from './routes/games.js';
import { usersRoutes } from './routes/users.js';
import { cartRoutes } from './routes/cart.js';
import { checkoutRoutes } from './routes/checkout.js';

const PORT = Number(process.env.PORT) || 3000;

const app = Fastify({
  logger: false,
});

app.get('/health', async () => {
  return { status: 'ok' };
});

app.register(gamesRoutes, { prefix: '/games' });
app.register(usersRoutes, { prefix: '/users' });
app.register(cartRoutes, { prefix: '/users/:id/cart' });
app.register(checkoutRoutes, { prefix: '/users/:id/checkout' });

app.setNotFoundHandler((request, reply) => {
  reply.code(404).send({ error: 'Route not found' });
});

app.setErrorHandler((err, request, reply) => {
  if (err instanceof HttpError) {
    return reply.code(err.statusCode).send({ error: err.message });
  }

  if (err.validation || err.statusCode === 400) {
    return reply.code(400).send({ error: err.message || 'Bad request' });
  }

  console.error(err);
  return reply.code(500).send({ error: 'Internal server error' });
});

try {
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`[03-fastify] listening on http://localhost:${PORT}`);
} catch (err) {
  console.error(err);
  process.exit(1);
}