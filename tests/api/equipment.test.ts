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
  equipmentIsActive: true,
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
          equipmentIsActive: null,
          equipmentMaintenanceContract: null,
        },
      }),
    ).toEqual(['ME-001', 'ME-002', 'ME-003']);
  });
});

describe('台帳の、決まった値から選ぶ項目の絞り込み', () => {
  beforeEach(async () => {
    const equipment = [
      ['ME-001', true, '加入'],
      ['ME-002', true, '未加入'],
      ['ME-003', false, '加入'],
      ['ME-004', false, '未加入'],
    ] as const;
    for (const [
      equipmentId,
      equipmentIsActive,
      equipmentMaintenanceContract,
    ] of equipment) {
      await addEquipment(db, {
        equipmentId,
        facilityCode: 'A',
        equipmentIsActive,
        equipmentMaintenanceContract,
      });
    }
  });

  it.each([
    [{ equipmentIsActive: true }, ['ME-001', 'ME-002']],
    [{ equipmentIsActive: false }, ['ME-003', 'ME-004']],
    [{ equipmentMaintenanceContract: '加入' }, ['ME-001', 'ME-003']],
    [{ equipmentMaintenanceContract: '未加入' }, ['ME-002', 'ME-004']],
    [
      { equipmentIsActive: true, equipmentMaintenanceContract: '加入' },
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
    const details = await request('GET', '/equipment/id/ME-001', {
      as: 'userA',
    });
    expect(details.body).toMatchObject({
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
    const details = await request('GET', '/equipment/id/ME-001', {
      as: 'adminB',
    });

    expect(update.status).toBe(404);
    expect(details.status).toBe(404);
    expect((await listLedger()).items[0]?.equipmentName).toBe('変更前');
  });
});

describe('稼働状況の入力', () => {
  it('省略して登録すると、稼働中になる', async () => {
    const { equipmentIsActive: _, ...body } = newEquipment;
    await request('POST', '/equipment/add', { as: 'userA', body });

    expect((await listLedger()).items[0]?.equipmentIsActive).toBe(true);
  });

  it('使用終了に更新でき、省略した更新では変わらない', async () => {
    await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
    const { equipmentIsActive: _, ...rest } = newEquipment;
    for (const updatedItem of [{ ...rest, equipmentIsActive: false }, rest]) {
      const { status } = await request('PUT', '/equipment/update', {
        as: 'userA',
        body: { updatedItem },
      });
      expect(status).toBe(204);
      expect((await listLedger()).items[0]?.equipmentIsActive).toBe(false);
    }
  });

  it.each(['active', '', null])('%oは400になる', async (equipmentIsActive) => {
    const { status } = await request('POST', '/equipment/add', {
      as: 'userA',
      body: { ...newEquipment, equipmentIsActive },
    });

    expect(status).toBe(400);
    expect(await listLedgerIds()).toEqual([]);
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

describe('1件の取得', () => {
  it('院内管理IDと、編集できる10項目を返す', async () => {
    const equipment = {
      ...newEquipment,
      equipmentNotes: '予備機',
      equipmentStorageLocation: 'ME室',
    };
    await request('POST', '/equipment/add', { as: 'userA', body: equipment });

    const { status, body } = await request('GET', '/equipment/id/ME-001', {
      as: 'userA',
    });

    expect(status).toBe(200);
    // 購入日は日本時間の日付で返す
    expect(body).toEqual(equipment);
  });

  it('使用終了の機器と、空の項目がある機器も返す', async () => {
    await db.insert(equipmentLedger).values({
      equipmentId: 'ME-001',
      facilityCode: 'A',
      equipmentName: '名前だけの機器',
      equipmentIsActive: false,
    });

    const { body } = await request('GET', '/equipment/id/ME-001', {
      as: 'userA',
    });

    expect(body).toEqual({
      equipmentId: 'ME-001',
      equipmentName: '名前だけの機器',
      equipmentModel: null,
      equipmentManufacturer: null,
      equipmentSerialNumber: null,
      equipmentType: null,
      acquisitionDate: null,
      equipmentIsActive: false,
      equipmentNotes: null,
      equipmentMaintenanceContract: null,
      equipmentStorageLocation: null,
    });
  });

  it.each([
    'ME/001',
    '輸液 1号',
    '50%',
    'A?b#c',
    'types',
  ])('院内管理IDが%sでも、変換して送れば取得できる', async (equipmentId) => {
    await addEquipment(db, { equipmentId, facilityCode: 'A' });

    const { status, body } = await request(
      'GET',
      `/equipment/id/${encodeURIComponent(equipmentId)}`,
      { as: 'userA' },
    );

    expect(status).toBe(200);
    expect(body.equipmentId).toBe(equipmentId);
  });

  it('台帳に無い院内管理IDは、404になる', async () => {
    const { status, body } = await request('GET', '/equipment/id/ME-999', {
      as: 'userA',
    });

    expect(status).toBe(404);
    expect(body).toEqual({ code: 'NOT_FOUND' });
  });
});

describe('入力の候補', () => {
  const MODELS_PATH = `/equipment/models?equipmentType=${encodeURIComponent('輸液ポンプ')}`;

  const listCandidates = async (path: string) => {
    const { status, body } = await request('GET', path, { as: 'userA' });
    expect(status).toBe(200);
    return body;
  };

  it('自分の施設の値だけを、重複なしの昇順で返す', async () => {
    await addEquipment(db, {
      equipmentId: 'ME-003',
      facilityCode: 'A',
      equipmentType: '輸液ポンプ',
      equipmentManufacturer: 'メーカーB',
      equipmentModel: 'TE-261',
    });
    for (const equipmentId of ['ME-002', 'ME-001']) {
      await addEquipment(db, {
        equipmentId,
        facilityCode: 'A',
        equipmentManufacturer: 'メーカーA',
      });
    }
    await addEquipment(db, {
      equipmentId: 'ME-004',
      facilityCode: 'A',
      equipmentType: '人工呼吸器',
      equipmentManufacturer: 'メーカーC',
      equipmentModel: 'PB980',
    });
    await addEquipment(db, {
      equipmentId: 'ME-005',
      facilityCode: 'B',
      equipmentType: '除細動器',
      equipmentManufacturer: 'メーカーD',
      equipmentModel: 'TEC-5600',
    });

    expect(await listCandidates('/equipment/ids')).toEqual({
      items: ['ME-001', 'ME-002', 'ME-003', 'ME-004'],
    });
    expect(await listCandidates('/equipment/types')).toEqual({
      items: ['人工呼吸器', '輸液ポンプ'],
    });
    expect(await listCandidates('/equipment/manufacturers')).toEqual({
      items: ['メーカーA', 'メーカーB', 'メーカーC'],
    });
    // 型番は、指定した種別のものだけ
    expect(await listCandidates(MODELS_PATH)).toEqual({
      items: ['TE-171', 'TE-261'],
    });
  });

  it('空（nullと空文字）は除く', async () => {
    for (const [equipmentId, empty] of [
      ['ME-001', null],
      ['ME-002', ''],
    ] as const) {
      await addEquipment(db, {
        equipmentId,
        facilityCode: 'A',
        equipmentManufacturer: empty,
        equipmentModel: empty,
      });
      await addEquipment(db, {
        equipmentId: `${equipmentId}-2`,
        facilityCode: 'A',
        equipmentType: empty,
      });
    }

    expect(await listCandidates('/equipment/types')).toEqual({
      items: ['輸液ポンプ'],
    });
    expect(await listCandidates('/equipment/manufacturers')).toEqual({
      items: ['テルモ'],
    });
    expect(await listCandidates(MODELS_PATH)).toEqual({ items: [] });
  });

  it.each([
    '/equipment/ids',
    '/equipment/types',
    '/equipment/manufacturers',
    MODELS_PATH,
  ])('1件も無いとき、%sは200と空の配列を返す', async (path) => {
    expect(await listCandidates(path)).toEqual({ items: [] });
  });

  it('稼働状況で絞り込み、省略すると稼働中だけになる', async () => {
    for (const [equipmentId, equipmentIsActive] of [
      ['ME-001', true],
      ['ME-002', false],
    ] as const) {
      await addEquipment(db, {
        equipmentId,
        facilityCode: 'A',
        equipmentIsActive,
        equipmentType: `種別-${equipmentId}`,
        equipmentManufacturer: `メーカー-${equipmentId}`,
      });
    }

    const both = 'equipmentIsActive=true&equipmentIsActive=false';
    expect(await listCandidates('/equipment/ids')).toEqual({
      items: ['ME-001'],
    });
    expect(
      await listCandidates('/equipment/ids?equipmentIsActive=false'),
    ).toEqual({ items: ['ME-002'] });
    expect(await listCandidates(`/equipment/ids?${both}`)).toEqual({
      items: ['ME-001', 'ME-002'],
    });
    expect(await listCandidates('/equipment/types')).toEqual({
      items: ['種別-ME-001'],
    });
    expect(await listCandidates('/equipment/manufacturers')).toEqual({
      items: ['メーカー-ME-001'],
    });
  });

  it('型番も稼働状況で絞り込む', async () => {
    await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
    await addEquipment(db, {
      equipmentId: 'ME-002',
      facilityCode: 'A',
      equipmentIsActive: false,
      equipmentModel: 'TE-112',
    });

    expect(await listCandidates(MODELS_PATH)).toEqual({ items: ['TE-171'] });
    expect(
      await listCandidates(`${MODELS_PATH}&equipmentIsActive=false`),
    ).toEqual({ items: ['TE-112'] });
  });

  it('決まった値に無い稼働状況は、400になる', async () => {
    const { status, body } = await request(
      'GET',
      '/equipment/ids?equipmentIsActive=active',
      { as: 'userA' },
    );

    expect(status).toBe(400);
    expect(body.code).toBe('INVALID_INPUT');
  });
});
