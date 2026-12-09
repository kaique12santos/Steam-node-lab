import { HttpError, sendJson } from './http-utils.js';
import { listGames } from './handlers/games.js';
import { addWalletBalance, getUser, getUserLibrary } from './handlers/users.js';
import { addToCart, getCart, removeFromCart } from './handlers/cart.js';
import { checkoutCart } from './handlers/checkout.js';

const USER_ID_RE = /^\/users\/(\d+)$/;
const USER_WALLET_RE = /^\/users\/(\d+)\/wallet$/;
const USER_LIBRARY_RE = /^\/users\/(\d+)\/library$/;
const USER_CART_RE = /^\/users\/(\d+)\/cart$/;
const USER_CART_ITEM_RE = /^\/users\/(\d+)\/cart\/(\d+)$/;
const USER_CHECKOUT_RE = /^\/users\/(\d+)\/checkout$/;

export async function routeRequest(req, res, url) {
  const { method } = req;
  const { pathname } = url;

  if (method === 'GET' && pathname === '/health') {
    return sendJson(res, 200, { status: 'ok' });
  }

  if (method === 'GET' && pathname === '/games') {
    return listGames(req, res, url);
  }

  let match;

  if ((match = USER_ID_RE.exec(pathname)) && method === 'GET') {
    return getUser(req, res, Number(match[1]));
  }

  if ((match = USER_WALLET_RE.exec(pathname)) && method === 'POST') {
    return addWalletBalance(req, res, Number(match[1]));
  }

  if ((match = USER_LIBRARY_RE.exec(pathname)) && method === 'GET') {
    return getUserLibrary(req, res, Number(match[1]));
  }

  if ((match = USER_CART_RE.exec(pathname))) {
    const userId = Number(match[1]);
    if (method === 'GET') return getCart(req, res, userId);
    if (method === 'POST') return addToCart(req, res, userId);
  }

  if ((match = USER_CART_ITEM_RE.exec(pathname)) && method === 'DELETE') {
    return removeFromCart(req, res, Number(match[1]), Number(match[2]));
  }
  if ((match = USER_CHECKOUT_RE.exec(pathname)) && method === 'POST'){
    return checkoutCart(req, res, Number(match[1]))
  }

  throw new HttpError(404, 'Route not found');
}