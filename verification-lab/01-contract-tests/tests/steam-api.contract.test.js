import { describe, it, expect } from 'vitest';

const API_URL = process.env.API_URL || 'http://localhost:3000';

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body !== undefined && !headers['content-type']) {
    headers['content-type'] = 'application/json';
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });

  let body = null;
  if (res.status !== 204) {
    const text = await res.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
  }

  return { status: res.status, body };
}

describe('Steam API Contract Tests', () => {
  it('GET /health retorna 200 e { status: "ok" }', async () => {
    const res = await request('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /games respeita paginação e filtros de genre, maxPrice e onSale', async () => {
    const paginated = await request('/games?page=2&limit=10');
    expect(paginated.status).toBe(200);
    expect(paginated.body.data).toHaveLength(10);
    expect(paginated.body.meta).toMatchObject({
      page: 2,
      limit: 10,
      total: 1000,
      totalPages: 100,
    });

    const filtered = await request('/games?genre=RPG&maxPrice=15000&onSale=true&limit=50');
    expect(filtered.status).toBe(200);
    expect(Array.isArray(filtered.body.data)).toBe(true);
    expect(filtered.body.data.length).toBeGreaterThan(0);
    expect(filtered.body.data.length).toBeLessThanOrEqual(50);

    for (const game of filtered.body.data) {
      expect(game.genre).toBe('RPG');
      expect(game.price_cents).toBeLessThanOrEqual(15000);
      expect(Boolean(game.is_on_sale)).toBe(true);
    }
  });

  it('Executa fluxo completo de compra para o usuário 1 (player_broke)', async () => {
    // Confirma estado inicial do usuário 1
    const initialUser = await request('/users/1');
    expect(initialUser.status).toBe(200);
    expect(initialUser.body.username).toBe('player_broke');
    expect(initialUser.body.balance_cents).toBe(0);

    // 1. Adiciona jogo 1 (10000 centavos) ao carrinho -> 201
    const addFirst = await request('/users/1/cart', {
      method: 'POST',
      body: JSON.stringify({ game_id: 1 }),
    });
    expect(addFirst.status).toBe(201);

    // Confirma item e total no carrinho
    const cartBeforeCheckout = await request('/users/1/cart');
    expect(cartBeforeCheckout.status).toBe(200);
    expect(cartBeforeCheckout.body.total_cents).toBe(10000);
    expect(cartBeforeCheckout.body.items.some((item) => item.game_id === 1)).toBe(true);

    // 2. Tenta adicionar jogo 1 novamente -> 409
    const addDuplicate = await request('/users/1/cart', {
      method: 'POST',
      body: JSON.stringify({ game_id: 1 }),
    });
    expect(addDuplicate.status).toBe(409);

    // 3. Tenta finalizar checkout sem saldo -> 422
    const failedCheckout = await request('/users/1/checkout', {
      method: 'POST',
    });
    expect(failedCheckout.status).toBe(422);

    // Saldo continua 0 e biblioteca continua vazia
    const userAfterFail = await request('/users/1');
    expect(userAfterFail.status).toBe(200);
    expect(userAfterFail.body.balance_cents).toBe(0);

    const libraryAfterFail = await request('/users/1/library');
    expect(libraryAfterFail.status).toBe(200);
    expect(libraryAfterFail.body.items).toHaveLength(0);

    // 4. Adiciona 15000 centavos via carteira -> 200
    const deposit = await request('/users/1/wallet', {
      method: 'POST',
      body: JSON.stringify({ amount_cents: 15000 }),
    });
    expect(deposit.status).toBe(200);
    expect(deposit.body.balance_cents).toBe(15000);

    // 5. Finaliza checkout com saldo suficiente -> 201
    const successCheckout = await request('/users/1/checkout', {
      method: 'POST',
    });
    expect(successCheckout.status).toBe(201);
    expect(successCheckout.body.purchased_games).toEqual([1]);
    expect(successCheckout.body.total_paid_cents).toBe(10000);
    expect(successCheckout.body.remaining_balance_cents).toBe(5000);

    // 6. Confirma jogo 1 presente na biblioteca
    const libraryAfterSuccess = await request('/users/1/library');
    expect(libraryAfterSuccess.status).toBe(200);
    expect(libraryAfterSuccess.body.items.some((item) => item.game_id === 1)).toBe(true);

    // 7. Confirma carrinho vazio após checkout
    const cartAfterSuccess = await request('/users/1/cart');
    expect(cartAfterSuccess.status).toBe(200);
    expect(cartAfterSuccess.body.items).toHaveLength(0);
    expect(cartAfterSuccess.body.total_cents).toBe(0);

    // 8. Tenta adicionar jogo 1 novamente ao carrinho após já possuí-lo -> 409
    const addOwned = await request('/users/1/cart', {
      method: 'POST',
      body: JSON.stringify({ game_id: 1 }),
    });
    expect(addOwned.status).toBe(409);
  });

  it('Remove jogo do carrinho via DELETE /users/2/cart/{gameId}', async () => {
    const addRes = await request('/users/2/cart', {
      method: 'POST',
      body: JSON.stringify({ game_id: 2 }),
    });
    expect(addRes.status).toBe(201);

    const deleteRes = await request('/users/2/cart/2', {
      method: 'DELETE',
    });
    expect(deleteRes.status).toBe(204);

    const cartRes = await request('/users/2/cart');
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.items.some((item) => item.game_id === 2)).toBe(false);

    // Remover novamente item ausente retorna 404
    const deleteMissingRes = await request('/users/2/cart/2', {
      method: 'DELETE',
    });
    expect(deleteMissingRes.status).toBe(404);
  });

  it('Valida erros 404 (usuário/jogo inexistente) e 400 (carteira negativa ou checkout vazio)', async () => {
    const missingUser = await request('/users/999999');
    expect(missingUser.status).toBe(404);

    const missingGameCart = await request('/users/2/cart', {
      method: 'POST',
      body: JSON.stringify({ game_id: 999999 }),
    });
    expect(missingGameCart.status).toBe(404);

    const missingUserCart = await request('/users/999999/cart', {
      method: 'POST',
      body: JSON.stringify({ game_id: 2 }),
    });
    expect(missingUserCart.status).toBe(404);

    const negativeWallet = await request('/users/2/wallet', {
      method: 'POST',
      body: JSON.stringify({ amount_cents: -500 }),
    });
    expect(negativeWallet.status).toBe(400);

    const emptyCheckout = await request('/users/2/checkout', {
      method: 'POST',
    });
    expect(emptyCheckout.status).toBe(400);
  });
});
