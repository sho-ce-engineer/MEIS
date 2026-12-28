import { formatInTimeZone } from 'date-fns-tz';
import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { inspectionResults } from '~/server/db/schema';
import {
  addEquipment,
  addInspectionItem,
  addTwoFacilities,
} from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(async () => {
  await addTwoFacilities(db);
  for (const equipmentId of ['ME-001', 'ME-002']) {
    await addEquipment(db, { equipmentId, facilityCode: 'A' });
  }
  await addEquipment(db, { equipmentId: 'ME-B', facilityCode: 'B' });
  await addInspectionItem(db, { inspectionItemId: '外観', facilityCode: 'A' });
  await addInspectionItem(db, { inspectionItemId: '流量', facilityCode: 'A' });
  await addInspectionItem(db, {
    inspectionItemId: '定期の項目',
    facilityCode: 'A',
    inspectionType: 'periodic',
  });
  await addInspectionItem(db, {
    inspectionItemId: 'Bの項目',
    facilityCode: 'B',
  });
});

const buildResult = (
  inspectionItemId: string,
  result: string | number,
  overrides: object = {},
) => ({
  resultId: crypto.randomUUID(),
  inspectionItemId,
  equipmentId: 'ME-001',
  equipmentSerialNumber: 'SN-ME-001',
  result,
  notes: '',
  inspectionDate: '2026-04-01T01:00:00.000Z',
  ...overrides,
});

const save = (results: object[], as = 'userA') =>
  request('POST', '/inspection/results', { as, body: { results } });

interface History {
  items: {
    equipmentId: string;
    inspectionDate: string;
    userName: string;
    inspectionType: string;
    inspectionResults: Record<
      string,
      { resultId: string; result: string; notes: string }
    >;
  }[];
  total: number;
}
const listHistory = async (body: object = {}, as = 'userA') => {
  const response = await request('POST', '/inspection/results/history', {
    as,
    body,
  });
  expect(response.status).toBe(200);
  return response.body as History;
};

describe('点検結果の保存と履歴', () => {
  it('1回の点検が、項目ごとの結果と備考を持つ1件の履歴になる', async () => {
    const { status } = await save([
      buildResult('外観', 'OK', { notes: '傷なし' }),
      buildResult('流量', 100.5),
    ]);

    expect(status).toBe(204);
    const { items, total } = await listHistory();
    expect(total).toBe(1);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      equipmentId: 'ME-001',
      equipmentName: '輸液ポンプ',
      inspectionDate: '2026-04-01',
      userName: 'userA',
      inspectionType: 'daily',
      inspectionResults: {
        外観: { result: 'OK', notes: '傷なし' },
        流量: { result: '100.5' },
      },
    });
    expect(await listHistory({}, 'adminB')).toEqual({ items: [], total: 0 });
  });

  it.each([
    ['他の施設の点検項目', { inspectionItemId: 'Bの項目' }],
    ['他の施設の機器', { equipmentId: 'ME-B' }],
  ])('%sが混ざっていれば、1件も保存しない', async (_, overrides) => {
    const { status } = await save([
      buildResult('外観', 'OK'),
      buildResult('流量', 100, overrides),
    ]);

    expect(status).toBeGreaterThanOrEqual(400);
    expect((await listHistory()).total).toBe(0);
  });

  it('点検の種類と機器で絞り込め、点検日の新しい順に並ぶ', async () => {
    await save([buildResult('外観', 'OK')]);
    await save([
      buildResult('外観', 'NG', {
        equipmentId: 'ME-002',
        equipmentSerialNumber: 'SN-ME-002',
        inspectionDate: '2026-04-02T01:00:00.000Z',
      }),
    ]);
    await save([
      buildResult('定期の項目', 'OK', {
        inspectionDate: '2026-04-03T01:00:00.000Z',
      }),
    ]);
    const listDates = async (body: object) => {
      const { items, total } = await listHistory(body);
      expect(total).toBe(items.length);
      return items.map((item) => item.inspectionDate);
    };

    expect(await listDates({})).toEqual([
      '2026-04-03',
      '2026-04-02',
      '2026-04-01',
    ]);
    expect(await listDates({ inspectionType: 'daily' })).toEqual([
      '2026-04-02',
      '2026-04-01',
    ]);
    expect(
      await listDates({ filterCriteria: { equipmentId: 'ME-001' } }),
    ).toEqual(['2026-04-03', '2026-04-01']);
  });

  it('決まった値に無い点検の種類で絞り込むと400', async () => {
    const { status, body } = await request(
      'POST',
      '/inspection/results/history',
      { as: 'userA', body: { inspectionType: '日常点検' } },
    );

    expect(status).toBe(400);
    expect(body.details).toEqual({
      fields: [{ field: 'inspectionType', reason: 'invalid_value' }],
    });
  });

  it('別の施設に同じ院内管理IDの機器があっても、自分の施設の機器だけが結び付く', async () => {
    await addEquipment(db, {
      equipmentId: 'ME-001',
      facilityCode: 'B',
      equipmentName: '別の施設の機器',
    });
    await save([buildResult('外観', 'OK')]);

    const { items, total } = await listHistory();
    expect(total).toBe(1);
    expect(items).toMatchObject([{ equipmentName: '輸液ポンプ' }]);
    expect(
      await listHistory({ filterCriteria: { equipmentName: '別の施設' } }),
    ).toEqual({ items: [], total: 0 });
  });

  it.each([
    ['別の番号', 'SN-NEW'],
    ['空', null],
  ])('台帳の製造番号を%sに変えても、過去の点検が、点検したときの番号のまま残る', async (_, equipmentSerialNumber) => {
    await save([buildResult('外観', 'OK')]);

    const { status } = await request('PUT', '/equipment/update', {
      as: 'userA',
      body: {
        updatedItem: {
          equipmentId: 'ME-001',
          equipmentName: '輸液ポンプ',
          equipmentSerialNumber,
        },
      },
    });

    expect(status).toBe(204);
    const { items, total } = await listHistory();
    expect(total).toBe(1);
    expect(items).toMatchObject([
      { equipmentId: 'ME-001', equipmentSerialNumber: 'SN-ME-001' },
    ]);
  });

  it('製造番号の絞り込みは、台帳の今の番号ではなく、点検したときの番号で探す', async () => {
    await save([buildResult('外観', 'OK')]);
    await request('PUT', '/equipment/update', {
      as: 'userA',
      body: {
        updatedItem: {
          equipmentId: 'ME-001',
          equipmentName: '輸液ポンプ',
          equipmentSerialNumber: 'SN-NEW',
        },
      },
    });
    await save([
      buildResult('外観', 'NG', {
        equipmentSerialNumber: 'SN-NEW',
        inspectionDate: '2026-04-02T01:00:00.000Z',
      }),
    ]);
    const listDates = async (equipmentSerialNumber: string) => {
      const { items, total } = await listHistory({
        filterCriteria: { equipmentSerialNumber },
      });
      expect(total).toBe(items.length);
      return items.map((item) => item.inspectionDate);
    };

    expect(await listDates('SN-ME-001')).toEqual(['2026-04-01']);
    expect(await listDates('SN-NEW')).toEqual(['2026-04-02']);
  });
});

it('点検の件数は、日本時間の日付で数える', async () => {
  // 日本時間では4月1日の23:59と、4月2日の0:00
  await save([
    buildResult('外観', 'OK', { inspectionDate: '2026-04-01T14:59:00.000Z' }),
    buildResult('流量', 100, { inspectionDate: '2026-04-01T14:59:00.000Z' }),
  ]);
  await save([
    buildResult('外観', 'OK', { inspectionDate: '2026-04-01T15:00:00.000Z' }),
  ]);
  const countOn = async (jpyDate: string, as = 'userA') =>
    (
      await request('POST', '/inspection/results/count', {
        as,
        body: { jpyDate },
      })
    ).body;

  expect(await countOn('2026-04-01')).toEqual({ count: 1 });
  expect(await countOn('2026-04-02')).toEqual({ count: 1 });
  expect(await countOn('2026-04-03')).toEqual({ count: 0 });
  expect(await countOn('2026-04-01', 'adminB')).toEqual({ count: 0 });
});

it('点検者は、画面から送られた値によらず、ログイン中の本人になる', async () => {
  const { status } = await save([
    buildResult('外観', 'OK', { userId: 'adminA' }),
  ]);

  expect(status).toBe(204);
  expect((await listHistory()).items).toMatchObject([{ userName: 'userA' }]);
});

describe('点検結果の削除', () => {
  const remove = (resultIds: string[], as: string) =>
    request('DELETE', '/inspection/results', { as, body: { resultIds } });

  const setSavedAt = (resultId: string, createdAt: string | null) =>
    db
      .update(inspectionResults)
      .set({ createdAt })
      .where(eq(inspectionResults.resultId, resultId));

  const startOfToday = () =>
    new Date(
      `${formatInTimeZone(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd')}T00:00:00+09:00`,
    );

  const countResults = () => db.$count(inspectionResults);

  it.each([
    ['本人', 'userA', 'userA', 204],
    ['管理者', 'userA', 'adminA', 204],
    ['一般の別の人', 'adminA', 'userA', 403],
  ])('当日分を%sが消す（保存は%s、削除は%s）と%i', async (_, savedBy, removedBy, status) => {
    // 点検日が過去でも、保存した日が今日なら当日分
    const result = buildResult('外観', 'OK');
    await save([result], savedBy);

    expect((await remove([result.resultId], removedBy)).status).toBe(status);

    expect(await countResults()).toBe(status === 204 ? 0 : 1);
  });

  it('他の施設の点検は、管理者でも消えない', async () => {
    const result = buildResult('外観', 'OK');
    await save([result]);

    await remove([result.resultId], 'adminB');

    expect(await countResults()).toBe(1);
  });

  it('日本時間の今日の0時ちょうどに保存した分は消せる', async () => {
    const result = buildResult('外観', 'OK');
    await save([result]);
    await setSavedAt(result.resultId, startOfToday().toISOString());

    expect((await remove([result.resultId], 'userA')).status).toBe(204);
    expect(await countResults()).toBe(0);
  });

  it.each([
    'userA',
    'adminA',
  ])('前の日に保存した分と、保存した日時が無い分は、%sでも400で消えない', async (as) => {
    const yesterday = buildResult('外観', 'OK');
    const unknown = buildResult('流量', 100);
    await save([yesterday, unknown]);
    await setSavedAt(
      yesterday.resultId,
      new Date(startOfToday().getTime() - 1).toISOString(),
    );
    await setSavedAt(unknown.resultId, null);

    expect((await remove([yesterday.resultId], as)).status).toBe(400);
    expect((await remove([unknown.resultId], as)).status).toBe(400);
    expect(await countResults()).toBe(2);
  });

  it('消せない分が混ざっていれば、1件も消さない', async () => {
    const own = buildResult('外観', 'OK');
    const others = buildResult('流量', 100);
    await save([own], 'userA');
    await save([others], 'adminA');

    const { status } = await remove([own.resultId, others.resultId], 'userA');

    expect(status).toBe(403);
    expect(await countResults()).toBe(2);
  });
});
