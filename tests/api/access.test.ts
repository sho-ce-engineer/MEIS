import { beforeEach, describe, expect, it } from 'vitest';
import { addTwoFacilities, addUser } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const adminRoutes = [
  ['POST', '/settings/users'],
  ['PUT', '/settings/role'],
  ['DELETE', '/settings/user'],
  ['POST', '/settings/invitations'],
] as const;

const routes = [
  ...adminRoutes,
  ['PATCH', '/settings/user-data'],
  ['POST', '/equipment/ledger'],
  ['GET', '/equipment/id/ME-001'],
  ['POST', '/equipment/add'],
  ['PUT', '/equipment/update'],
  ['POST', '/equipment/import'],
  ['GET', '/equipment/types'],
  ['GET', '/equipment/manufacturers'],
  ['GET', '/equipment/models'],
  ['GET', '/equipment/ids'],
  ['GET', '/equipment/download-sample-xlsx-ledger'],
  ['POST', '/inspection/items/list'],
  ['POST', '/inspection/items/details'],
  ['POST', '/inspection/items'],
  ['PUT', '/inspection/items'],
  ['DELETE', '/inspection/items'],
  ['POST', '/inspection/items/copy'],
  ['PUT', '/inspection/items/sorted'],
  ['POST', '/inspection/items/types'],
  ['POST', '/inspection/results/history'],
  ['POST', '/inspection/results/count'],
  ['POST', '/inspection/results'],
  ['DELETE', '/inspection/results'],
  ['POST', '/issues/list'],
  ['GET', '/issues/count'],
  ['POST', '/issues'],
  ['DELETE', '/issues'],
  ['GET', '/notifications/announcements'],
  ['GET', '/notifications/announcements/unread-count'],
  ['GET', '/notifications/announcements/1'],
  ['PUT', '/notifications/announcements/1/read-status'],
] as const;

describe('ログインの確認', () => {
  it.each(routes)('未ログインの %s %s は401', async (method, path) => {
    const { status } = await request(method, path);
    expect(status).toBe(401);
  });

  it.each(routes)('削除済みのユーザーの %s %s は401', async (method, path) => {
    await addUser(db, {
      userId: 'deletedA',
      facilityCode: 'A',
      userRole: 'admin',
      deletedAt: '2026-01-01T00:00:00Z',
    });

    const { status } = await request(method, path, { as: 'deletedA' });

    expect(status).toBe(401);
  });
});

describe('管理者の確認', () => {
  it('requireAdminを付けたAPIは、すべて下の403のテストの対象に入っている', async () => {
    const { app } = await import('~/server/v2/app');
    const { requireAdmin } = await import('~/server/v2/auth/require-admin');

    const guardedRoutes = app.routes
      .filter(({ handler }) => handler === requireAdmin)
      .map(({ method, path }) => [method, path.replace('/api/v2', '')]);

    expect(guardedRoutes.toSorted()).toEqual(adminRoutes.toSorted());
  });

  it.each(adminRoutes)('一般ユーザーの %s %s は403', async (method, path) => {
    const { status } = await request(method, path, { as: 'userA' });
    expect(status).toBe(403);
  });
});

it('無いURLは404でNOT_FOUND', async () => {
  const { status, body } = await request('GET', '/unknown', { as: 'userA' });

  expect(status).toBe(404);
  expect(body).toEqual({ code: 'NOT_FOUND' });
});
