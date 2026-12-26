import { beforeEach, describe, expect, it } from 'vitest';
import { equipmentLedger } from '~/server/db/schema';
import { addEquipment, addTwoFacilities } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const newEquipment = {
  equipmentId: 'ME-001',
  equipmentName: 'シリンジポンプ',
  equipmentModel: 'TE-351',
  equipmentManufacturer: 'テルモ',
  equipmentSerialNumber: 'SN-001',
  equipmentType: 'シリンジポンプ',
  acquisitionDate: '2024-04-01',
  equipmentStatus: 'active',
  equipmentMaintenanceContract: '加入',
};

const listLedger = async (body: object = {}, as = 'userA') => {
  const response = await request('POST', '/equipment/ledger', { as, body });
  expect(response.status).toBe(200);
  return response.body as {
    items: Record<string, unknown>[];
    total: number;
  };
};

const listLedgerIds = async (body: object = {}, as = 'userA') =>
  (await listLedger(body, as)).items.map(({ equipmentId }) => equipmentId);

describe('機器の登録', () => {
  it('登録した機器が、自分の施設の台帳にだけ出る', async () => {
    const { status } = await request('POST', '/equipment/add', {
      as: 'userA',
      body: newEquipment,
    });

    expect(status).toBe(204);
    const { items, total } = await listLedger();
    expect(total).toBe(1);
    // 購入日は日本時間の0時として保存し、日付で返す
    expect(items[0]).toMatchObject(newEquipment);
    expect(await listLedgerIds({}, 'adminB')).toEqual([]);
  });

  it('院内管理IDの重複は同じ施設の中だけで409になる', async () => {
    await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });

    const sameFacility = await request('POST', '/equipment/add', {
      as: 'userA',
      body: newEquipment,
    });
    const otherFacility = await request('POST', '/equipment/add', {
      as: 'adminB',
      body: newEquipment,
    });

    expect(sameFacility.status).toBe(409);
    expect(otherFacility.status).toBe(204);
  });
});

describe('台帳の一覧', () => {
  beforeEach(async () => {
    await addEquipment(db, {
      equipmentId: 'ME-001',
      facilityCode: 'A',
      equipmentName: '輸液ポンプ',
      acquisitionDate: '2024-03-31T15:00:00Z',
    });
    await addEquipment(db, {
      equipmentId: 'ME-002',
      facilityCode: 'A',
      equipmentName: 'シリンジポンプ',
      acquisitionDate: '2022-03-31T15:00:00Z',
    });
    await addEquipment(db, {
      equipmentId: 'ME-003',
      facilityCode: 'A',
      equipmentName: '人工呼吸器',
      equipmentModel: 'PB980',
      acquisitionDate: '2023-03-31T15:00:00Z',
    });
    await addEquipment(db, { equipmentId: 'ME-004', facilityCode: 'B' });
  });

  it('並べ替えとページ分けが効き、件数は全体の数になる', async () => {
    const sort = { sortRow: 'acquisitionDate', sortOrder: 'desc' };

    const firstPage = await listLedger({ ...sort, page: 1, itemsPerPage: 2 });
    const secondPage = await listLedger({ ...sort, page: 2, itemsPerPage: 2 });

    expect(firstPage.items.map((item) => item.equipmentId)).toEqual([
      'ME-001',
      'ME-003',
    ]);
    expect(secondPage.items.map((item) => item.equipmentId)).toEqual([
      'ME-002',
    ]);
    expect(firstPage.total).toBe(3);
    expect(secondPage.total).toBe(3);
  });

  it('機器名称と型番は部分一致で絞り込み、条件はすべて満たすものだけになる', async () => {
    expect(
      await listLedgerIds({ filterCriteria: { equipmentName: 'ポンプ' } }),
    ).toEqual(['ME-001', 'ME-002']);
    expect(
      await listLedgerIds({ filterCriteria: { equipmentModel: 'pb9' } }),
    ).toEqual(['ME-003']);

    const both = await listLedger({
      filterCriteria: { equipmentName: 'ポンプ', equipmentId: '002' },
    });
    expect(both.items.map((item) => item.equipmentId)).toEqual(['ME-002']);
    expect(both.total).toBe(1);
  });

  it.each([
    ['equipmentType', '吸器'],
    ['equipmentManufacturer', 'ヴィディ'],
    ['equipmentSerialNumber', 'n-9'],
  ])('%sも部分一致で絞り込む', async (key, value) => {
    await addEquipment(db, {
      equipmentId: 'ME-005',
      facilityCode: 'A',
      equipmentType: '人工呼吸器',
      equipmentManufacturer: 'コヴィディエン',
      equipmentSerialNumber: 'SN-999',
    });

    expect(await listLedgerIds({ filterCriteria: { [key]: value } })).toEqual([
      'ME-005',
    ]);
  });

  it('searchは機器名称の部分一致で絞り込む', async () => {
    expect(await listLedgerIds({ search: 'ポンプ' })).toEqual([
      'ME-001',
      'ME-002',
    ]);
  });

  it('空の値は、絞り込みの条件に含めない', async () => {
    expect(
      await listLedgerIds({
        filterCriteria: {
          equipmentStatus: '',
          equipmentMaintenanceContract: null,
        },
      }),
    ).toEqual(['ME-001', 'ME-002', 'ME-003']);
  });
});

describe('台帳の、決まった値から選ぶ項目の絞り込み', () => {
  beforeEach(async () => {
    const equipment = [
      ['ME-001', 'active', '加入'],
      ['ME-002', 'active', '未加入'],
      ['ME-003', 'inactive', '加入'],
      ['ME-004', 'inactive', '未加入'],
    ] as const;
    for (const [
      equipmentId,
      equipmentStatus,
      equipmentMaintenanceContract,
    ] of equipment) {
      await addEquipment(db, {
        equipmentId,
        facilityCode: 'A',
        equipmentStatus,
        equipmentMaintenanceContract,
      });
    }
  });

  it.each([
    [{ equipmentStatus: 'active' }, ['ME-001', 'ME-002']],
    [{ equipmentStatus: 'inactive' }, ['ME-003', 'ME-004']],
    [{ equipmentMaintenanceContract: '加入' }, ['ME-001', 'ME-003']],
    [{ equipmentMaintenanceContract: '未加入' }, ['ME-002', 'ME-004']],
    [
      { equipmentStatus: 'active', equipmentMaintenanceContract: '加入' },
      ['ME-001'],
    ],
  ])('%oは、値が完全に一致する機器だけになる', async (filterCriteria, expected) => {
    const { items, total } = await listLedger({ filterCriteria });

    expect(items.map((item) => item.equipmentId)).toEqual(expected);
    expect(total).toBe(expected.length);
  });
});

describe('機器の更新', () => {
  beforeEach(() =>
    addEquipment(db, {
      equipmentId: 'ME-001',
      facilityCode: 'A',
      equipmentName: '変更前',
    }),
  );

  it('更新した内容が台帳と詳細に出る', async () => {
    const { status } = await request('PUT', '/equipment/update', {
      as: 'userA',
      body: { updatedItem: { ...newEquipment, equipmentName: '変更後' } },
    });

    expect(status).toBe(204);
    expect((await listLedger()).items[0]).toMatchObject({
      equipmentName: '変更後',
      acquisitionDate: '2024-04-01',
    });
    const details = await request('POST', '/equipment/details', {
      as: 'userA',
      body: { equipmentId: 'ME-001' },
    });
    expect(details.body).toEqual({
      equipmentName: '変更後',
      equipmentModel: 'TE-351',
      equipmentSerialNumber: 'SN-001',
      equipmentType: 'シリンジポンプ',
    });
  });

  it('更新すると、更新日時が今の日時に変わる', async () => {
    await db.update(equipmentLedger).set({ updatedAt: '2024-01-01T00:00:00Z' });
    const startedAt = Date.now();

    const { status } = await request('PUT', '/equipment/update', {
      as: 'userA',
      body: { updatedItem: { ...newEquipment, equipmentName: '変更後' } },
    });

    expect(status).toBe(204);
    const [row] = await db
      .select({ updatedAt: equipmentLedger.updatedAt })
      .from(equipmentLedger);
    const updatedAt = new Date(row?.updatedAt ?? 0).getTime();
    expect(updatedAt).toBeGreaterThanOrEqual(startedAt);
    expect(updatedAt).toBeLessThanOrEqual(Date.now());
  });

  it('他の施設の機器は、読むことも書き換えることもできない', async () => {
    const update = await request('PUT', '/equipment/update', {
      as: 'adminB',
      body: { updatedItem: { ...newEquipment, equipmentName: '変更後' } },
    });
    const details = await request('POST', '/equipment/details', {
      as: 'adminB',
      body: { equipmentId: 'ME-001' },
    });

    expect(update.status).toBe(404);
    expect(details.status).toBe(404);
    expect((await listLedger()).items[0]?.equipmentName).toBe('変更前');
  });
});

describe('機器の取り込み', () => {
  it('登録済みの院内管理IDは上書きせずに飛ばし、残りを登録する', async () => {
    await addEquipment(db, {
      equipmentId: 'ME-001',
      facilityCode: 'A',
      equipmentName: '登録済み',
    });

    const { status } = await request('POST', '/equipment/import', {
      as: 'userA',
      body: {
        ledgerData: [
          newEquipment,
          { equipmentId: 'ME-002', equipmentName: '追加', equipmentType: null },
        ],
      },
    });

    expect(status).toBe(204);
    const { items } = await listLedger();
    expect(items.map((item) => item.equipmentName)).toEqual([
      '登録済み',
      '追加',
    ]);
  });

  it('途中の1行が保存できなければ、1件も登録しない', async () => {
    const { status } = await request('POST', '/equipment/import', {
      as: 'userA',
      body: {
        ledgerData: [
          newEquipment,
          { equipmentId: 'X'.repeat(51), equipmentName: 'IDが長すぎる' },
        ],
      },
    });

    expect(status).toBeGreaterThanOrEqual(400);
    expect(await listLedgerIds()).toEqual([]);
  });
});

describe('入力の候補', () => {
  it('自分の施設の値だけを、重複なしで返す', async () => {
    await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
    await addEquipment(db, { equipmentId: 'ME-002', facilityCode: 'A' });
    await addEquipment(db, {
      equipmentId: 'ME-003',
      facilityCode: 'B',
      equipmentType: '人工呼吸器',
      equipmentManufacturer: 'コヴィディエン',
      equipmentModel: 'PB980',
    });
    const as = 'userA';

    const types = await request('GET', '/equipment/types', { as });
    const manufacturers = await request('GET', '/equipment/manufacturer', {
      as,
    });
    const models = await request('POST', '/equipment/models', {
      as,
      body: { equipmentType: '輸液ポンプ' },
    });
    const ids = await request('GET', '/equipment/id', { as });

    expect(types.body).toEqual([{ equipmentType: '輸液ポンプ' }]);
    expect(manufacturers.body).toEqual([{ equipmentManufacturer: 'テルモ' }]);
    expect(models.body).toEqual([{ equipmentModel: 'TE-171' }]);
    expect(ids.body.toSorted()).toEqual(['ME-001', 'ME-002']);
  });
});
