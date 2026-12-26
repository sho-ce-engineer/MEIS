import type { MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';

/**
 * 管理者用のAPIの定義に付ける。例：`.post('/users', requireAdmin, ...)`
 * authMiddlewareが取った権限を見るだけで、DBには問い合わせない
 */
export const requireAdmin: MiddlewareHandler<{
  Variables: Variables;
}> = async (c, next) => {
  if (c.get('userRole') !== 'admin') {
    throw new HTTPException(403, { message: '管理者権限がありません。' });
  }

  await next();
};
