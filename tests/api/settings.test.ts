import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  announcements,
  issues,
  userNotifications,
  users,
} from '~/server/db/schema';
import {
  addEquipment,
  addInspectionItem,
  addTwoFacilities,
} from '../support/seed';
import { startApi } from '../support/startApi';

const { db, mails, request } = await startApi();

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

const addInspectionResultOfUserA = async () => {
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
};

describe('メンバーの管理', () => {
  it('自分の施設のメンバーだけを返す', async () => {
    const { items, total } = await listUsers();

    expect(items.map(({ userId }) => userId)).toEqual(['adminA', 'userA']);
    expect(total).toBe(2);
  });

  it('並び順とページを指定できる', async () => {
    const { body } = await request('POST', '/settings/users', {
      as: 'adminA',
      body: { page: 2, itemsPerPage: 1, sortRow: 'userRole', sortOrder: 'asc' },
    });

    expect(body).toEqual({
      items: [{ userId: 'userA', userName: 'userA', userRole: 'general' }],
      total: 2,
    });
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

  it('権限を変えたメンバーだけ、updated_atが新しくなる', async () => {
    const before = '2026-01-01 00:00:00+00';
    await db.update(users).set({ updatedAt: before });

    await changeRole('userA', 'admin');

    const rows = await db.query.users.findMany();
    const changed = rows.filter(({ updatedAt }) => updatedAt !== before);
    expect(changed.map(({ userId }) => userId)).toEqual(['userA']);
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
    await addInspectionResultOfUserA();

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

  it.each([
    'hard',
    'soft',
  ] as const)('お知らせを読んだメンバーを削除すると、既読の記録も消える（%s）', async (deleteType) => {
    await db
      .insert(announcements)
      .values({ id: 1, title: 'お知らせ', message: '本文' });
    await db.insert(userNotifications).values([
      { userId: 'userA', announcementId: 1, isViewed: true },
      { userId: 'adminA', announcementId: 1, isViewed: true },
    ]);
    if (deleteType === 'soft') await addInspectionResultOfUserA();

    const { status, body } = await deleteUser('userA');

    expect(status).toBe(200);
    expect(body).toEqual({ deleteType });
    const rows = await db.query.userNotifications.findMany();
    expect(rows.map(({ userId }) => userId)).toEqual(['adminA']);
  });

  it('トラブル報告だけがあるメンバーも、行を残して削除する', async () => {
    await db.insert(issues).values({
      issueId: 'issue-1',
      facilityCode: 'A',
      reporterUserId: 'userA',
      respondedAt: '2026-04-01T01:00:00Z',
      location: 'ICU',
      description: '電源が入らない',
    });

    const { status, body } = await deleteUser('userA');

    expect(status).toBe(200);
    expect(body).toEqual({ deleteType: 'soft' });
    expect((await listUsers()).items.map(({ userId }) => userId)).toEqual([
      'adminA',
    ]);
    expect(
      (await request('GET', '/issues/issue-1', { as: 'adminA' })).body,
    ).toMatchObject({ reporterName: 'userA' });
  });

  it('削除するメンバーの行を、点検の記録を調べる前にロックする', async () => {
    const query = vi.spyOn(pg.Client.prototype, 'query');

    await deleteUser('userA');

    const statements = query.mock.calls.map(([statement]) => {
      const { text } = statement as unknown as { text?: string };
      return text ?? String(statement);
    });
    query.mockRestore();
    const lock = statements.findIndex((sql) => /"users".*for update/.test(sql));
    const check = statements.findIndex((sql) =>
      sql.includes('from "inspection_results"'),
    );
    expect(lock).toBeGreaterThan(-1);
    expect(check).toBeGreaterThan(lock);
  });
});

describe('メンバーの招待', () => {
  it('招待した人と施設を、7日間の期限付きで保存し、メールで伝える', async () => {
    await db
      .update(users)
      .set({ userName: '招待 花子' })
      .where(eq(users.userId, 'adminA'));

    const { status } = await request('POST', '/settings/invitations', {
      as: 'adminA',
      body: { email: 'new@example.com', userRole: 'general' },
    });

    expect(status).toBe(204);
    const invitations = await db.query.invitations.findMany();
    expect(invitations).toMatchObject([
      {
        email: 'new@example.com',
        facilityCode: 'A',
        userRole: 'general',
        invitedByUserId: 'adminA',
      },
    ]);
    // 招待した人の名前と施設名は、DBの値を使う
    expect(mails[0]?.text).toContain('A病院 の招待 花子様');
    const sevenDaysLater = Date.now() + 7 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(invitations[0]?.expiresAt ?? 0).getTime();
    expect(Math.abs(expiresAt - sevenDaysLater)).toBeLessThan(60_000);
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

  it('パスワードは、入力したときだけ変わる', async () => {
    const update = (password?: string) =>
      request('PATCH', '/settings/user-data', {
        as: 'userA',
        body: { userName: 'userA', userEmail: 'userA@example.com', password },
      });
    const getPassword = async () => {
      const users = await db.query.users.findMany();
      return users.find(({ userId }) => userId === 'userA')?.password ?? '';
    };

    await update();
    expect(await getPassword()).toBe('not-a-hash');

    await update('new-password');
    expect(await bcrypt.compare('new-password', await getPassword())).toBe(
      true,
    );
  });
});
