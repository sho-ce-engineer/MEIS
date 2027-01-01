import { beforeEach, describe, expect, it } from 'vitest';
import * as schema from '~/server/db/schema';
import { addTwoFacilities } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

const PAST = '2020-01-01T00:00:00Z';
const FUTURE = '2999-01-01T00:00:00Z';

const addAnnouncements = (
  values: Partial<typeof schema.announcements.$inferInsert>[],
) =>
  db
    .insert(schema.announcements)
    .values(values.map((value) => ({ title: '題', message: '本文', ...value })))
    .returning({ id: schema.announcements.id });

/** 利用者に出さないお知らせ */
const unpublished = [
  ['止めた', { isActive: false }],
  ['期限の切れた', { startsAt: PAST, expiresAt: PAST }],
  ['公開前の', { startsAt: FUTURE }],
] as const;

interface ListResponse {
  items: { announcementId: number; title: string; isViewed: boolean }[];
  total: number;
}

const listAnnouncements = async (as: string, query = '') => {
  const { status, body } = await request(
    'GET',
    `/notifications/announcements${query}`,
    { as },
  );
  expect(status).toBe(200);
  return body as ListResponse;
};

const getAnnouncement = (as: string, id: number | string) =>
  request('GET', `/notifications/announcements/${id}`, { as });

const markAsRead = (as: string, id: number | string) =>
  request('PUT', `/notifications/announcements/${id}/read-status`, { as });

const getUnreadCount = async (as: string) => {
  const { status, body } = await request(
    'GET',
    '/notifications/announcements/unread-count',
    { as },
  );
  expect(status).toBe(200);
  return body;
};

beforeEach(async () => {
  await addTwoFacilities(db);
});

describe('一覧', () => {
  it('表に出す列だけを、新しい順に返す', async () => {
    await addAnnouncements([
      { title: '古い', createdAt: '2026-03-31T15:00:00Z' },
      {
        title: '新しい',
        createdAt: '2026-04-30T15:00:00Z',
        importanceLevel: 'high',
      },
    ]);

    expect(await listAnnouncements('userA')).toEqual({
      items: [
        {
          announcementId: 2,
          title: '新しい',
          importanceLevel: 'high',
          createdAt: '2026-05-01',
          isViewed: false,
        },
        {
          announcementId: 1,
          title: '古い',
          importanceLevel: 'normal',
          createdAt: '2026-04-01',
          isViewed: false,
        },
      ],
      total: 2,
    });
  });

  it('お知らせが無ければ、空の一覧を返す', async () => {
    expect(await listAnnouncements('userA')).toEqual({ items: [], total: 0 });
  });

  it('重要度は、文字の順ではなく低い順・高い順に並べる', async () => {
    await addAnnouncements([
      { title: '中', importanceLevel: 'normal' },
      { title: '高', importanceLevel: 'high' },
      { title: '低', importanceLevel: 'low' },
    ]);
    const getTitles = async (sortOrder: string) =>
      (
        await listAnnouncements(
          'userA',
          `?sortBy=importanceLevel&sortOrder=${sortOrder}`,
        )
      ).items.map(({ title }) => title);

    expect(await getTitles('asc')).toEqual(['低', '中', '高']);
    expect(await getTitles('desc')).toEqual(['高', '中', '低']);
  });

  it.each([
    ['createdAt', 'asc'],
    ['createdAt', 'desc'],
    ['importanceLevel', 'asc'],
    ['importanceLevel', 'desc'],
    ['title', 'asc'],
    ['title', 'desc'],
  ])('%s（%s）の値が同じでも、ページをまたいで重複も抜けも無い', async (sortBy, sortOrder) => {
    const added = await addAnnouncements(
      Array.from({ length: 25 }, () => ({ createdAt: PAST })),
    );
    // 行を書き換えて、DBの中の並びをIDの順から崩す
    await db.update(schema.announcements).set({ audience: 'all' });

    const ids: number[] = [];
    for (const page of [1, 2, 3]) {
      const { items, total } = await listAnnouncements(
        'userA',
        `?page=${page}&itemsPerPage=10&sortBy=${sortBy}&sortOrder=${sortOrder}`,
      );
      expect(total).toBe(25);
      ids.push(...items.map(({ announcementId }) => announcementId));
    }

    const expected = added.map(({ id }) => id).sort((a, b) => a - b);
    expect(ids).toEqual(sortOrder === 'asc' ? expected : expected.reverse());
  });
});

describe('出すお知らせ', () => {
  it.each(
    unpublished,
  )('%sお知らせは、一覧・未読の件数に入らず、1件の取得と既読は404', async (_, values) => {
    const [target] = await addAnnouncements([values]);
    const id = target?.id ?? 0;

    expect(await listAnnouncements('userA')).toEqual({ items: [], total: 0 });
    expect(await getUnreadCount('userA')).toEqual({ count: 0 });
    for (const send of [getAnnouncement, markAsRead]) {
      expect(await send('userA', id)).toEqual({
        status: 404,
        body: { code: 'NOT_FOUND' },
      });
    }
    expect(await db.query.userNotifications.findMany()).toEqual([]);
  });

  it('公開の期間に入っているお知らせは出す', async () => {
    await addAnnouncements([{ startsAt: PAST, expiresAt: FUTURE }]);

    expect((await listAnnouncements('userA')).total).toBe(1);
    expect(await getUnreadCount('userA')).toEqual({ count: 1 });
  });
});

describe('1件の取得', () => {
  it('本文を返し、既読にはしない', async () => {
    await addAnnouncements([
      { title: '停電', message: '本文1', createdAt: '2026-03-31T15:00:00Z' },
    ]);

    expect(await getAnnouncement('userA', 1)).toEqual({
      status: 200,
      body: {
        announcementId: 1,
        title: '停電',
        message: '本文1',
        importanceLevel: 'normal',
        createdAt: '2026-04-01',
        isViewed: false,
        viewedAt: null,
      },
    });
    expect(await getUnreadCount('userA')).toEqual({ count: 1 });
  });
});

describe('既読', () => {
  it('本人の分だけに付き、一覧・1件・未読の件数に反映される', async () => {
    await addAnnouncements([{ title: '1つ目' }, { title: '2つ目' }]);

    const { status, body } = await markAsRead('userA', 1);

    expect(status).toBe(200);
    expect(body).toEqual({
      isViewed: true,
      viewedAt: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/,
      ),
    });
    expect((await getAnnouncement('userA', 1)).body).toMatchObject(body);
    const { items } = await listAnnouncements('userA', '?sortOrder=asc');
    expect(items.map(({ title, isViewed }) => [title, isViewed])).toEqual([
      ['1つ目', true],
      ['2つ目', false],
    ]);
    expect(await getUnreadCount('userA')).toEqual({ count: 1 });

    const others = await listAnnouncements('adminA');
    expect(others.items.map(({ isViewed }) => isViewed)).toEqual([
      false,
      false,
    ]);
    expect(await getUnreadCount('adminA')).toEqual({ count: 2 });
  });

  it('すでに既読なら、記録を増やさず、既読にした日時も変えない', async () => {
    await addAnnouncements([{}]);
    await db.insert(schema.userNotifications).values({
      userId: 'userA',
      announcementId: 1,
      isViewed: true,
      viewedAt: '2026-05-01T00:00:00Z',
    });

    expect(await markAsRead('userA', 1)).toEqual({
      status: 200,
      body: { isViewed: true, viewedAt: '2026-05-01T09:00:00+09:00' },
    });
    expect(await db.query.userNotifications.findMany()).toHaveLength(1);
  });

  it('ほぼ同時に2回送っても、記録は1つだけ', async () => {
    await addAnnouncements([{}]);

    const responses = await Promise.all([
      markAsRead('userA', 1),
      markAsRead('userA', 1),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    expect(await db.query.userNotifications.findMany()).toHaveLength(1);
  });
});

describe('入力の誤り', () => {
  it('存在しないお知らせは404で、既読の記録も作らない', async () => {
    for (const send of [getAnnouncement, markAsRead]) {
      expect(await send('userA', 999)).toEqual({
        status: 404,
        body: { code: 'NOT_FOUND' },
      });
    }
    expect(await db.query.userNotifications.findMany()).toEqual([]);
  });

  it.each([
    ['abc', 'invalid_type'],
    ['0', 'too_small'],
    ['2147483648', 'too_big'],
  ])('お知らせのIDが%sの場合、400', async (id, reason) => {
    for (const send of [getAnnouncement, markAsRead]) {
      expect(await send('userA', id)).toEqual({
        status: 400,
        body: {
          code: 'INVALID_INPUT',
          details: { fields: [{ field: 'announcementId', reason }] },
        },
      });
    }
  });

  it.each([
    ['sortBy=message', 'sortBy', 'invalid_value'],
    ['sortOrder=up', 'sortOrder', 'invalid_value'],
    ['page=0', 'page', 'too_small'],
    ['sortRow=title', 'sortRow', 'not_allowed'],
    ['itemsPerPage=1000000', 'itemsPerPage', 'too_big'],
  ])('一覧の条件が%sの場合、400', async (query, field, reason) => {
    expect(
      await request('GET', `/notifications/announcements?${query}`, {
        as: 'userA',
      }),
    ).toEqual({
      status: 400,
      body: { code: 'INVALID_INPUT', details: { fields: [{ field, reason }] } },
    });
  });
});

it('重要度は、3つの値のほかはDBに入れられない', async () => {
  await expect(
    addAnnouncements([{ importanceLevel: '高' }]),
  ).rejects.toMatchObject({
    cause: { constraint: 'announcements_importance_level_check' },
  });
});
