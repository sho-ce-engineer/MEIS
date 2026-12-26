import { Hono } from 'hono';
import { except } from 'hono/combine';
import { authMiddleware, requireAdmin } from '~/server/v2/auth';
import authRouter from '~/server/v2/auth/router';
import equipmentRouter from '~/server/v2/equipment/router';
import inspectionRouter from '~/server/v2/inspection/router';
import issuesRouter from '~/server/v2/issues/router';
import { errorHandler } from '~/server/v2/lib/error-handler';
import notificationsRouter from '~/server/v2/notifications/router';
import settingsRouter from '~/server/v2/settings/router';
import type { ApiError } from '~/types/api-error';

/** v2のAPIの組み立て。実行環境（Nuxtなど）の入口から読み込む */
export const app = new Hono()
  .basePath('/api/v2')
  .use('*', except('/api/v2/accounts', authMiddleware))
  .use('/settings/users', requireAdmin)
  .use('/settings/role', requireAdmin)
  .use('/settings/user', requireAdmin)
  .use('/settings/invitations', requireAdmin)
  .route('/accounts', authRouter)
  .route('/notifications', notificationsRouter)
  .route('/issues', issuesRouter)
  .route('/inspection', inspectionRouter)
  .route('/equipment', equipmentRouter)
  .route('/settings', settingsRouter)
  .notFound((c) => c.json<ApiError>({ code: 'NOT_FOUND' }, 404))
  .onError(errorHandler);
