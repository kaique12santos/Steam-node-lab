import { json, parsePositiveInt } from './http.ts';
import {
  handleAddCartItem,
  handleGetCart,
  handleRemoveCartItem,
} from './routes/cart.ts';
import { handleCheckout } from './routes/checkout.ts';
import { handleListGames } from './routes/games.ts';
import {
  handleAddFunds,
  handleGetLibrary,
  handleGetUser,
} from './routes/users.ts';

const PORT = Number(process.env.PORT ?? 3000);

const server = Bun.serve({
  hostname: '0.0.0.0',
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    const { pathname } = url;
    const { method } = req;

    if (method === 'GET' && pathname === '/health') {
      return json({ status: 'ok' }, 200);
    }

    if (method === 'GET' && pathname === '/games') {
      return handleListGames(url);
    }

    const segments = pathname.split('/').filter(Boolean);

    if (segments[0] === 'users' && segments.length >= 2) {
      const userId = parsePositiveInt(segments[1]);
      if (userId === null) {
        return json({ error: 'Invalid user id' }, 400);
      }

      if (segments.length === 2 && method === 'GET') {
        return handleGetUser(userId);
      }

      if (segments.length === 3) {
        const sub = segments[2];
        if (sub === 'wallet' && method === 'POST') {
          return handleAddFunds(userId, req);
        }
        if (sub === 'cart' && method === 'GET') {
          return handleGetCart(userId);
        }
        if (sub === 'cart' && method === 'POST') {
          return handleAddCartItem(userId, req);
        }
        if (sub === 'checkout' && method === 'POST') {
          return handleCheckout(userId);
        }
        if (sub === 'library' && method === 'GET') {
          return handleGetLibrary(userId);
        }
      }

      if (segments.length === 4 && segments[2] === 'cart' && method === 'DELETE') {
        const gameId = parsePositiveInt(segments[3]);
        if (gameId === null) {
          return json({ error: 'Invalid game id' }, 400);
        }
        return handleRemoveCartItem(userId, gameId);
      }
    }

    return json({ error: 'Not found' }, 404);
  },
});

console.log(`[lv3/01-bun-native] Servidor rodando em http://0.0.0.0:${server.port}`);
