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
  ['POST', '/equipment/details'],
  ['POST', '/equipment/add'],
  ['PUT', '/equipment/update'],
  ['POST', '/equipment/import'],
  ['GET', '/equipment/types'],
  ['GET', '/equipment/manufacturer'],
  ['POST', '/equipment/models'],
  ['GET', '/equipment/id'],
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
  ['POST', '/notifications/announcements'],
  ['GET', '/notifications/unread-count'],
  ['PATCH', '/notifications/already-read'],
] as const;

describe('ログインの確認', () => {
  it.each(routes)('未ログインの %s %s は401', async (method, path) => {
    const { status } = await request(method, path);
    expect(status).toBe(401);
  });

  it('削除済みのユーザーは、施設のデータを読めない', async () => {
    await addUser(db, {
      userId: 'deletedA',
      facilityCode: 'A',
      deletedAt: '2026-01-01T00:00:00Z',
    });

    const { status, body } = await request('GET', '/equipment/types', {
      as: 'deletedA',
    });

    expect(status).toBeGreaterThanOrEqual(400);
    expect(status).toBeLessThan(500);
    expect(body).not.toBeInstanceOf(Array);
  });
});

describe('管理者の確認', () => {
  it.each(adminRoutes)('一般ユーザーの %s %s は403', async (method, path) => {
    const { status } = await request(method, path, { as: 'userA' });
    expect(status).toBe(403);
  });
});
