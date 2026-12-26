import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { HTTPException } from 'hono/http-exception';
import { decode } from 'next-auth/jwt';
import { AUTH_COOKIE_NAME, authSecret } from '~/server/v2/auth/authOptions';
import { getSessionUser } from '~/server/v2/auth/get-session/service';

export type Variables = {
  userId: string;
  facilityCode: string;
  facilityName: string;
  userRole: string;
};

export const authMiddleware: MiddlewareHandler<{
  Variables: Variables;
}> = async (c, next) => {
  const sessionToken = getCookie(c, AUTH_COOKIE_NAME);
  const payload = sessionToken
    ? await decode({ token: sessionToken, secret: authSecret }).catch(
        () => null,
      )
    : null;

  // Cookieが有効でも、使えるユーザーかどうかを毎回DBで確かめる
  const user =
    typeof payload?.userId === 'string'
      ? await getSessionUser({ userId: payload.userId })
      : undefined;

  if (!user) {
    throw new HTTPException(401, { message: 'ログインが必要です。' });
  }

  c.set('userId', user.userId);
  c.set('facilityCode', user.facilityCode);
  c.set('facilityName', user.facilityName ?? '');
  c.set('userRole', user.userRole);

  await next();
};

/** authMiddlewareが取った権限を見るので、必ずその後に置く */
export const requireAdmin: MiddlewareHandler<{
  Variables: Variables;
}> = async (c, next) => {
  if (c.get('userRole') !== 'admin') {
    throw new HTTPException(403, { message: '管理者権限がありません。' });
  }

  await next();
};
