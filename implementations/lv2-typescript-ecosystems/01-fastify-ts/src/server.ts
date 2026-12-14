import Fastify from 'fastify';
import { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { Type } from '@sinclair/typebox';
import { gamesRoutes } from './routes/games.js';
import { usersRoutes } from './routes/users.js';
import { cartRoutes } from './routes/cart.js';
import { checkoutRoutes } from './routes/checkout.js';

const PORT = Number(process.env.PORT ?? 3000);

const app = Fastify({
  logger: false,
}).withTypeProvider<TypeBoxTypeProvider>();

app.get(
  '/health',
  {
    schema: {
      response: {
        200: Type.Object({
          status: Type.Literal('ok'),
        }),
      },
    },
  },
  async () => {
    return { status: 'ok' as const };
  }
);

await app.register(gamesRoutes);
await app.register(usersRoutes);
await app.register(cartRoutes);
await app.register(checkoutRoutes);

try {
  const address =await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`[lv2/01-fastify-ts] Servidor rodando em ${address}`);
} catch (err) {
  console.error(err);
  process.exit(1);
}