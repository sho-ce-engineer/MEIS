import { beforeEach, expect, it } from 'vitest';
import { addEquipment, addTwoFacilities } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(async () => {
  await addTwoFacilities(db);
  await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
  await addEquipment(db, { equipmentId: 'ME-002', facilityCode: 'A' });
  await addEquipment(db, { equipmentId: 'ME-B', facilityCode: 'B' });
});

const addIssue = (overrides: object = {}, as = 'userA') =>
  request('POST', '/issues', {
    as,
    body: {
      reportedDate: '2026-04-01T01:00:00.000Z',
      reporter: 'userA',
      equipmentId: 'ME-001',
      location: 'ICU',
      description: '電源が入らない',
      ...overrides,
    },
  });

const listIssues = async (body: object = {}, as = 'userA') => {
  const response = await request('POST', '/issues/list', { as, body });
  expect(response.status).toBe(200);
  return response.body as {
    items: { issueId: string; reportedDate: string; description: string }[];
    total: number;
  };
};

it('報告した内容が、自分の施設の一覧にだけ出る', async () => {
  const { status } = await addIssue();

  expect(status).toBe(204);
  const { items, total } = await listIssues();
  expect(total).toBe(1);
  expect(items[0]).toMatchObject({
    reportedDate: '2026-04-01',
    reporter: 'userA',
    equipmentId: 'ME-001',
    location: 'ICU',
    description: '電源が入らない',
  });
  expect(await listIssues({}, 'adminB')).toEqual({ items: [], total: 0 });
});

it('他の施設の機器では報告できない', async () => {
  const { status } = await addIssue({ equipmentId: 'ME-B' });

  expect(status).toBeGreaterThanOrEqual(400);
  expect((await listIssues()).total).toBe(0);
});

it('日本時間の対応日・機器・場所で絞り込め、新しい順に並ぶ', async () => {
  // 日本時間では4月1日の23:59と、4月2日の0:00
  await addIssue({ description: '1日', reportedDate: '2026-04-01T14:59:00Z' });
  await addIssue({
    description: '2日',
    reportedDate: '2026-04-01T15:00:00Z',
    equipmentId: 'ME-002',
    location: '3階病棟',
  });
  const listDescriptions = async (filterCriteria: object) => {
    const { items, total } = await listIssues({ filterCriteria });
    expect(total).toBe(items.length);
    return items.map((item) => item.description);
  };

  expect(await listDescriptions({})).toEqual(['2日', '1日']);
  expect(await listDescriptions({ reportedDate: '2026-04-01' })).toEqual([
    '1日',
  ]);
  expect(await listDescriptions({ equipmentId: 'ME-002' })).toEqual(['2日']);
  expect(await listDescriptions({ location: '病棟' })).toEqual(['2日']);
});

it('当日の件数は、自分の施設の今日の報告だけを数える', async () => {
  await addIssue({ reportedDate: new Date().toISOString() });
  await addIssue({ reportedDate: '2026-04-01T01:00:00Z' });

  const own = await request('GET', '/issues/count', { as: 'userA' });
  const other = await request('GET', '/issues/count', { as: 'adminB' });

  expect(own.body).toEqual({ count: 1 });
  expect(other.body).toEqual({ count: 0 });
});

it('当日の報告は削除でき、他の施設からは削除できない', async () => {
  await addIssue({ reportedDate: new Date().toISOString() });
  const [issue] = (await listIssues()).items;
  const remove = (as: string) =>
    request('DELETE', '/issues', { as, body: { issueId: issue?.issueId } });

  await remove('adminB');
  expect((await listIssues()).total).toBe(1);

  expect((await remove('userA')).status).toBe(204);
  expect((await listIssues()).total).toBe(0);
});
