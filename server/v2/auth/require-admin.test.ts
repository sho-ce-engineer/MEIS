import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import type { Variables } from '~/server/v2/auth/middleware';
import { errorHandler } from '~/server/v2/lib/error-handler';
import { requireAdmin } from './require-admin';

const requestAs = (userRole: string) =>
  new Hono<{ Variables: Variables }>()
    .use('*', async (c, next) => {
      c.set('userRole', userRole);
      await next();
    })
    .get('/', requireAdmin, (c) => c.body(null, 204))
    .onError(errorHandler)
    .request('/');

describe('requireAdmin', () => {
  it('権限がadmin以外の場合、403になる', async () => {
    const res = await requestAs('general');

    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ message: '管理者権限がありません。' });
  });

  it('権限がadminの場合、通過する', async () => {
    expect((await requestAs('admin')).status).toBe(204);
  });
});
