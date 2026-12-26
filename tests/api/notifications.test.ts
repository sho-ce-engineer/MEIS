import { beforeEach, expect, it } from 'vitest';
import * as schema from '~/server/db/schema';
import { addTwoFacilities } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(async () => {
  await addTwoFacilities(db);
  await db.insert(schema.announcements).values([
    { title: '古い', message: '本文1', createdAt: '2026-03-31T15:00:00Z' },
    { title: '新しい', message: '本文2', createdAt: '2026-04-30T15:00:00Z' },
  ]);
});

const listAnnouncements = async (as: string) => {
  const { status, body } = await request(
    'POST',
    '/notifications/announcements',
    { as, body: {} },
  );
  expect(status).toBe(200);
  return body as {
    items: { id: number; title: string; isViewed: boolean }[];
    total: number;
  };
};

const getUnreadCount = async (as: string) =>
  (await request('GET', '/notifications/unread-count', { as })).body
    .unreadCount;

it('お知らせを新しい順に返す', async () => {
  const { items, total } = await listAnnouncements('userA');

  expect(total).toBe(2);
  expect(items).toMatchObject([
    { title: '新しい', createdAt: '2026-05-01', isViewed: false },
    { title: '古い', createdAt: '2026-04-01', isViewed: false },
  ]);
});

it('既読は本人の分だけに付き、2回送っても一覧と件数は重ならない', async () => {
  const [latest] = (await listAnnouncements('userA')).items;
  for (let i = 0; i < 2; i++) {
    const { status } = await request('PATCH', '/notifications/already-read', {
      as: 'userA',
      body: { notificationId: latest?.id, isViewed: true },
    });
    expect(status).toBe(200);
  }

  const { items } = await listAnnouncements('userA');
  expect(items.map(({ title, isViewed }) => [title, isViewed])).toEqual([
    ['新しい', true],
    ['古い', false],
  ]);
  const others = await listAnnouncements('adminA');
  expect(others.items.map(({ isViewed }) => isViewed)).toEqual([false, false]);
  expect(await getUnreadCount('userA')).toBe(1);
  expect(await getUnreadCount('adminA')).toBe(2);
});
