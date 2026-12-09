import express from 'express';
import { HttpError } from './errors.js';
import { gamesRouter } from './routes/games.js';
import { usersRouter } from './routes/users.js';
import { cartRouter } from './routes/cart.js';
import { checkoutRouter } from './routes/checkout.js';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.disable('x-powered-by');
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});
app.use('/games', gamesRouter);
app.use('/users', usersRouter);
app.use('/users/:id/cart', cartRouter);
app.use('/users/:id/checkout', checkoutRouter);

app.use((req, res, next) => {
  next(new HttpError(404, 'Route not found'));
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  if (err instanceof HttpError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`[02-express] listening on http://localhost:${PORT}`);
});