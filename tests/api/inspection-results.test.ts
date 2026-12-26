import { beforeEach, describe, expect, it } from 'vitest';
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
    inspectionType: '定期点検',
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
  userId: 'userA',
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
      inspectionType: '日常点検',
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
    expect(await listDates({ inspectionType: '日常点検' })).toEqual([
      '2026-04-02',
      '2026-04-01',
    ]);
    expect(
      await listDates({ filterCriteria: { equipmentId: 'ME-001' } }),
    ).toEqual(['2026-04-03', '2026-04-01']);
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

it('自分がその日に保存した点検は削除でき、他の施設からは削除できない', async () => {
  const result = buildResult('外観', 'OK', {
    inspectionDate: new Date().toISOString(),
  });
  await save([result]);
  const remove = (as: string) =>
    request('DELETE', '/inspection/results', {
      as,
      body: { resultIds: [result.resultId] },
    });

  await remove('adminB');
  expect((await listHistory()).total).toBe(1);

  expect((await remove('userA')).status).toBe(204);
  expect((await listHistory()).total).toBe(0);
});
