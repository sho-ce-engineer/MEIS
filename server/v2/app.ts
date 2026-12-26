import { Hono } from 'hono';
import { except } from 'hono/combine';
import { authMiddleware } from '~/server/v2/auth/middleware';
import authRouter from '~/server/v2/auth/router';
import equipmentRouter from '~/server/v2/features/equipment/router';
import inspectionRouter from '~/server/v2/features/inspection/router';
import issuesRouter from '~/server/v2/features/issues/router';
import notificationsRouter from '~/server/v2/features/notifications/router';
import settingsRouter from '~/server/v2/features/settings/router';
import { errorHandler } from '~/server/v2/lib/error-handler';
import type { ApiError } from '~/types/api-error';

/** v2のAPIの組み立て。実行環境（Nuxtなど）の入口から読み込む */
export const app = new Hono()
  .basePath('/api/v2')
  .use('*', except('/api/v2/accounts', authMiddleware))
  .route('/accounts', authRouter)
  .route('/notifications', notificationsRouter)
  .route('/issues', issuesRouter)
  .route('/inspection', inspectionRouter)
  .route('/equipment', equipmentRouter)
  .route('/settings', settingsRouter)
  .notFound((c) => c.json<ApiError>({ code: 'NOT_FOUND' }, 404))
  .onError(errorHandler);
