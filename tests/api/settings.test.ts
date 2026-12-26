import { beforeEach, describe, expect, it } from 'vitest';
import {
  addEquipment,
  addInspectionItem,
  addTwoFacilities,
} from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const listUsers = async () => {
  const { status, body } = await request('POST', '/settings/users', {
    as: 'adminA',
    body: {},
  });
  expect(status).toBe(200);
  return body as {
    items: { userId: string; userRole: string }[];
    total: number;
  };
};

const changeRole = (targetUserId: string, newUserRole: string) =>
  request('PUT', '/settings/role', {
    as: 'adminA',
    body: { targetUserId, newUserRole },
  });

const deleteUser = (targetUserId: string) =>
  request('DELETE', '/settings/user', {
    as: 'adminA',
    body: { targetUserId },
  });

describe('メンバーの管理', () => {
  it('自分の施設のメンバーだけを返す', async () => {
    const { items, total } = await listUsers();

    expect(items.map(({ userId }) => userId)).toEqual(['adminA', 'userA']);
    expect(total).toBe(2);
  });

  it('権限の変更は、管理者用のAPIにすぐ反映される', async () => {
    const { status } = await changeRole('userA', 'admin');

    expect(status).toBe(204);
    const asPromoted = await request('POST', '/settings/users', {
      as: 'userA',
      body: {},
    });
    expect(asPromoted.status).toBe(200);
  });

  it('他の施設のメンバーは、権限の変更も削除もできない', async () => {
    expect((await changeRole('adminB', 'general')).status).toBe(404);
    expect((await deleteUser('adminB')).status).toBe(404);

    const { status } = await request('POST', '/settings/users', {
      as: 'adminB',
      body: {},
    });
    expect(status).toBe(200);
  });

  it('点検の記録があるメンバーを削除しても、点検の履歴は残る', async () => {
    await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
    await addInspectionItem(db, {
      inspectionItemId: '外観',
      facilityCode: 'A',
    });
    await request('POST', '/inspection/results', {
      as: 'userA',
      body: {
        results: [
          {
            resultId: 'result-1',
            userId: 'userA',
            inspectionItemId: '外観',
            equipmentId: 'ME-001',
            equipmentSerialNumber: 'SN-ME-001',
            result: 'OK',
            inspectionDate: '2026-04-01T01:00:00.000Z',
          },
        ],
      },
    });

    const { status } = await deleteUser('userA');

    expect(status).toBe(200);
    expect((await listUsers()).items.map(({ userId }) => userId)).toEqual([
      'adminA',
    ]);
    const history = await request('POST', '/inspection/results/history', {
      as: 'adminA',
      body: {},
    });
    expect(history.body.items).toMatchObject([{ userName: 'userA' }]);
  });

  it('記録の無いメンバーを削除すると、行ごと消える', async () => {
    const { status } = await deleteUser('userA');

    expect(status).toBe(200);
    const users = await db.query.users.findMany();
    expect(users.map(({ userId }) => userId).toSorted()).toEqual([
      'adminA',
      'adminB',
    ]);
  });
});

describe('アカウント情報の更新', () => {
  it('本人の情報だけが変わる', async () => {
    const { status } = await request('PATCH', '/settings/user-data', {
      as: 'userA',
      body: { userName: '新しい名前', userEmail: 'new@example.com' },
    });

    expect(status).toBe(204);
    const users = await db.query.users.findMany();
    expect(
      Object.fromEntries(users.map((user) => [user.userId, user.userName])),
    ).toEqual({ adminA: 'adminA', userA: '新しい名前', adminB: 'adminB' });
  });

  it('ほかの人が使っているメールアドレスには409で変えられない', async () => {
    const { status } = await request('PATCH', '/settings/user-data', {
      as: 'userA',
      body: { userName: 'userA', userEmail: 'adminA@example.com' },
    });

    expect(status).toBe(409);
  });
});
