import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { announcements, userNotifications, users } from '~/server/db/schema';
import {
  addEquipment,
  addInspectionItem,
  addTwoFacilities,
  addUser,
} from '../support/seed';
import { startApi } from '../support/startApi';

const { db, mails, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const listUsers = async () => {
  const { status, body } = await request('GET', '/settings/users', {
    as: 'adminA',
  });
  expect(status).toBe(200);
  return body as {
    items: { userId: string; userRole: string }[];
    total: number;
  };
};

const changeRole = (userId: string, userRole: string) =>
  request('PUT', `/settings/users/${userId}/role`, {
    as: 'adminA',
    body: { userRole },
  });

/** 送ったSQLを、送った順に返す */
const captureStatements = async (run: () => Promise<unknown>) => {
  const query = vi.spyOn(pg.Client.prototype, 'query');
  await run();
  const statements = query.mock.calls.map(([statement]) => {
    const { text } = statement as unknown as { text?: string };
    return text ?? String(statement);
  });
  query.mockRestore();
  return statements;
};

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
    const { body } = await request(
      'GET',
      '/settings/users?page=2&itemsPerPage=1&sortBy=userRole&sortOrder=asc',
      { as: 'adminA' },
    );

    expect(body).toEqual({
      items: [{ userId: 'userA', userName: 'userA', userRole: 'general' }],
      total: 2,
    });
  });

  it.each([
    'userName',
    'userRole',
  ])('%sが同じメンバーが並んでも、全ページを通して1回ずつ出る', async (sortBy) => {
    // 登録した順やIDの順と、偶然そろわないようにする
    const added = [7, 2, 9, 4, 1, 8, 3, 6, 5].map((n) => `member-${n}`);
    for (const userId of added) {
      await addUser(db, { userId, facilityCode: 'A', userName: '同じ名前' });
    }

    const seen: string[] = [];
    for (let page = 1; page <= 4; page++) {
      const { body } = await request(
        'GET',
        `/settings/users?page=${page}&itemsPerPage=3&sortBy=${sortBy}`,
        { as: 'adminA' },
      );
      seen.push(...body.items.map((item: { userId: string }) => item.userId));
    }

    expect(seen.toSorted()).toEqual([...added, 'adminA', 'userA'].toSorted());
    const members = seen.filter((userId) => userId.startsWith('member-'));
    expect(members).toEqual(added.toSorted());
  });

  it('権限の変更は、変更後のメンバーを返し、管理者用のAPIにすぐ反映される', async () => {
    const { status, body } = await changeRole('userA', 'admin');

    expect(status).toBe(200);
    expect(body).toEqual({
      userId: 'userA',
      userName: 'userA',
      userRole: 'admin',
    });
    const asPromoted = await request('GET', '/settings/users', {
      as: 'userA',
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

  it('最後の管理者は、一般にできない', async () => {
    // 別の施設の管理者と、削除済みの管理者は数えない
    await addUser(db, {
      userId: 'deletedAdminA',
      facilityCode: 'A',
      userRole: 'admin',
      deletedAt: '2026-01-01T00:00:00Z',
    });

    const { status, body } = await changeRole('adminA', 'general');

    expect(status).toBe(400);
    expect(body).toEqual({ code: 'LAST_ADMIN' });
    expect((await listUsers()).items).toMatchObject([
      { userId: 'adminA', userRole: 'admin' },
      { userId: 'userA', userRole: 'general' },
    ]);
  });

  it('ほかに管理者がいれば、自分を一般にできる', async () => {
    await changeRole('userA', 'admin');

    const { status } = await changeRole('adminA', 'general');

    expect(status).toBe(200);
    const asDemoted = await request('GET', '/settings/users', {
      as: 'adminA',
    });
    expect(asDemoted.status).toBe(403);
  });

  it('権限を変える前に、管理者の行を決まった順でロックする', async () => {
    const statements = await captureStatements(() =>
      changeRole('userA', 'admin'),
    );

    const begin = statements.findIndex((sql) => /^begin/i.test(sql));
    const lock = statements.findIndex((sql) =>
      /from "users".*"user_role" =.*order by "users"."user_id" asc for update/.test(
        sql,
      ),
    );
    const update = statements.findIndex((sql) => /^update "users"/.test(sql));
    expect(begin).toBeGreaterThan(-1);
    expect(lock).toBeGreaterThan(begin);
    expect(update).toBeGreaterThan(lock);
  });

  it('他の施設のメンバーは、権限の変更も削除もできない', async () => {
    const changed = await changeRole('adminB', 'general');
    expect(changed.status).toBe(404);
    expect(changed.body).toEqual({ code: 'NOT_FOUND' });
    expect((await deleteUser('adminB')).status).toBe(404);

    const { status } = await request('GET', '/settings/users', {
      as: 'adminB',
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

  it('削除するメンバーの行を、点検の記録を調べる前にロックする', async () => {
    const statements = await captureStatements(() => deleteUser('userA'));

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

describe('本人の情報の変更', () => {
  const CURRENT_PASSWORD = 'current-password';

  beforeEach(async () => {
    await db
      .update(users)
      .set({ password: await bcrypt.hash(CURRENT_PASSWORD, 4) });
  });

  const updateProfile = (
    changes: Record<string, string>,
    currentPassword = CURRENT_PASSWORD,
  ) =>
    request('PATCH', '/settings/profile', {
      as: 'userA',
      body: { ...changes, currentPassword },
    });

  const getUsers = async () => {
    const rows = await db.query.users.findMany();
    return Object.fromEntries(rows.map((row) => [row.userId, row]));
  };

  it('送った項目だけが、本人の行でだけ変わる', async () => {
    const before = await getUsers();

    const { status, body } = await updateProfile({ userName: '新しい名前' });

    expect(status).toBe(200);
    expect(body).toEqual({
      userName: '新しい名前',
      userEmail: 'userA@example.com',
    });
    expect(await getUsers()).toEqual({
      ...before,
      userA: {
        ...before.userA,
        userName: '新しい名前',
        updatedAt: expect.any(String),
      },
    });
  });

  it('メールアドレスだけを変えられる', async () => {
    const { body } = await updateProfile({ userEmail: 'new@example.com' });

    expect(body).toEqual({ userName: 'userA', userEmail: 'new@example.com' });
  });

  it('変えた人だけ、updated_atが新しくなる', async () => {
    const before = '2026-01-01 00:00:00+00';
    await db.update(users).set({ updatedAt: before });

    await updateProfile({ userName: '新しい名前' });

    const changed = Object.values(await getUsers()).filter(
      ({ updatedAt }) => updatedAt !== before,
    );
    expect(changed.map(({ userId }) => userId)).toEqual(['userA']);
  });

  it('今のパスワードが違うと400になり、何も変わらない', async () => {
    const before = await getUsers();

    const { status, body } = await updateProfile(
      { userName: '新しい名前', password: 'new-password' },
      'wrong-password',
    );

    expect(status).toBe(400);
    expect(body).toEqual({ code: 'CURRENT_PASSWORD_INCORRECT' });
    expect(await getUsers()).toEqual(before);
  });

  it('ほかの人が使っているメールアドレスには409で変えられない', async () => {
    const { status, body } = await updateProfile({
      userEmail: 'adminA@example.com',
    });

    expect(status).toBe(409);
    expect(body).toEqual({ code: 'EMAIL_ALREADY_USED' });
  });

  it('パスワードを変えると、次からは新しいパスワードが要る', async () => {
    const { status } = await updateProfile({ password: 'new-password' });

    expect(status).toBe(200);
    const { userA } = await getUsers();
    expect(await bcrypt.compare('new-password', userA?.password ?? '')).toBe(
      true,
    );
    expect((await updateProfile({ userName: '名前' })).status).toBe(400);
    expect(
      (await updateProfile({ userName: '名前' }, 'new-password')).status,
    ).toBe(200);
  });
});
