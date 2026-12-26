import { Hono } from 'hono';
import type { Variables } from '~/server/v2/auth/middleware';
import itemsRouter from './items/router';
import resultsRouter from './results/router';

const app = new Hono<{ Variables: Variables }>()
  .route('/items', itemsRouter)
  .route('/results', resultsRouter);

export default app;
