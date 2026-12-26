import { Hono } from 'hono';
import type { Variables } from '~/server/v2/auth/middleware';
import resultsRouter from '~/server/v2/features/inspection/results/router';
import itemsRouter from '~/server/v2/inspection/items/router';

const app = new Hono<{ Variables: Variables }>()
  .route('/items', itemsRouter)
  .route('/results', resultsRouter);

export default app;
