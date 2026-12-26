import { eq } from 'drizzle-orm';
import type { User } from 'next-auth';
import { beforeEach, describe, expect, it } from 'vitest';
import * as schema from '~/server/db/schema';
import { addTwoFacilities } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, mails, recaptcha, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const signup = (overrides: object = {}) =>
  request('POST', '/accounts', {
    body: {
      email: 'new@example.com',
      password: 'password-1',
      userName: '新規ユーザー',
      recaptchaToken: 'token',
      ...overrides,
    },
  });

/** next-authがログインのときに呼ぶ、本人確認の処理 */
const login = async (password: string, email = 'new@example.com') => {
  const { authOptions } = await import('~/server/v2/auth/auth-options');
  const [provider] = authOptions.providers;
  const { authorize } = (
    provider as unknown as {
      options: { authorize: (input: object) => Promise<User | null> };
    }
  ).options;
  return await authorize({ email, password, recaptchaToken: 'token' });
};

const findUser = (email = 'new@example.com') =>
  db.query.users.findFirst({
    where: eq(schema.users.userEmail, email),
  });

describe('施設の新規登録', () => {
  it('施設と、その施設の管理者を作り、登録した内容でログインできる', async () => {
    const { status } = await signup({ facilityName: 'C病院' });

    expect(status).toBe(200);
    const user = await findUser();
    expect(user).toMatchObject({ userName: '新規ユーザー', userRole: 'admin' });
    const facilities = await db.query.facilities.findMany();
    expect(
      facilities.find((row) => row.facilityCode === user?.facilityCode),
    ).toMatchObject({ facilityName: 'C病院' });

    expect(await login('password-1')).toEqual({ id: user?.userId });
    expect(await login('wrong-password')).toBeNull();
    expect(mails.map(({ to }) => to)).toEqual([
      ['new@example.com'],
      ['owner@example.com'],
    ]);
  });

  it('登録済みのメールアドレスとreCAPTCHAの失敗では、登録しない', async () => {
    const duplicated = await signup({
      facilityName: 'C病院',
      email: 'userA@example.com',
    });
    recaptcha.success = false;
    const robot = await signup({ facilityName: 'C病院' });

    expect(duplicated.status).toBe(400);
    expect(robot.status).toBe(400);
    expect(await db.query.users.findMany()).toHaveLength(3);
    expect(await db.query.facilities.findMany()).toHaveLength(2);
  });
});

describe('招待からの登録', () => {
  const addInvitation = (
    overrides: Partial<typeof schema.invitations.$inferInsert> = {},
  ) =>
    db.insert(schema.invitations).values({
      inviteCode: 'invite-1',
      email: 'new@example.com',
      facilityCode: 'A',
      userRole: 'general',
      invitedByUserId: 'adminA',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      ...overrides,
    });

  it('招待された施設と権限で登録し、同じ招待コードは2回使えない', async () => {
    await addInvitation();

    const { status } = await signup({ inviteCode: 'invite-1' });

    expect(status).toBe(200);
    expect(await findUser()).toMatchObject({
      facilityCode: 'A',
      userRole: 'general',
    });
    await db
      .delete(schema.users)
      .where(eq(schema.users.userEmail, 'new@example.com'));
    expect((await signup({ inviteCode: 'invite-1' })).status).toBe(404);
  });

  it.each([
    'general',
    'admin',
  ])('%sを選んで招待すると、届いたメールの招待コードからその権限で登録される', async (userRole) => {
    const invitation = await request('POST', '/settings/invitations', {
      as: 'adminA',
      body: { email: 'new@example.com', userRole },
    });

    expect(invitation.status).toBe(204);
    expect(mails.map(({ to }) => to)).toEqual([['new@example.com']]);
    const inviteCode = mails[0]?.text.match(/invite=(\w+)/)?.[1];
    expect((await signup({ inviteCode })).status).toBe(200);
    expect(await findUser()).toMatchObject({ facilityCode: 'A', userRole });
  });

  it('期限切れの招待と、招待と違うメールアドレスでは登録できない', async () => {
    await addInvitation({ expiresAt: '2026-01-01T00:00:00Z' });
    await addInvitation({ inviteCode: 'invite-2', email: 'else@example.com' });

    expect((await signup({ inviteCode: 'invite-1' })).status).toBe(400);
    expect((await signup({ inviteCode: 'invite-2' })).status).toBe(400);
    expect(await findUser()).toBeUndefined();
  });
});

it('削除済みのユーザーはログインできない', async () => {
  await signup({ facilityName: 'C病院' });
  await db.update(schema.users).set({ deletedAt: '2026-01-01T00:00:00Z' });

  expect(await login('password-1')).toBeNull();
});
