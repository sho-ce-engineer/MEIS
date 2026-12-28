import { eq } from 'drizzle-orm';
import pg from 'pg';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { inspectionItems, inspectionResults } from '~/server/db/schema';
import {
  addEquipment,
  addInspectionItem,
  addTwoFacilities,
} from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const group = { equipmentModel: 'TE-171', inspectionType: 'daily' } as const;
const newItem = {
  ...group,
  equipmentType: '輸液ポンプ',
  inspectionItemCategory: 'measurement',
  inspectionItem: '流量',
  inspectionItemDescription: '100mL/hで測る',
  inspectionComponentType: 'number',
  suffix: 'mL/h',
  min: 0,
  max: 200,
  lowerLimit: 90.5,
  upperLimit: 110,
};

const listItems = async (
  query: Record<string, string> = group,
  as = 'userA',
) => {
  const { status, body } = await request(
    'GET',
    `/inspection/items?${new URLSearchParams(query)}`,
    { as },
  );
  expect(status).toBe(200);
  return body.items as { inspectionItemId: string; inspectionItem: string }[];
};
const listItemNames = async (query?: Record<string, string>, as?: string) =>
  (await listItems(query, as)).map((item) => item.inspectionItem);

const add = (body: object, as = 'userA') =>
  request('POST', '/inspection/items', { as, body });
const get = (id: string, as = 'userA') =>
  request('GET', `/inspection/items/${encodeURIComponent(id)}`, { as });
const update = (id: string, body: object, as = 'userA') =>
  request('PATCH', `/inspection/items/${encodeURIComponent(id)}`, { as, body });
const remove = (id: string, as = 'userA') =>
  request('DELETE', `/inspection/items/${encodeURIComponent(id)}`, { as });
const reorder = (inspectionItemIds: string[], as = 'userA') =>
  request('PUT', '/inspection/items/order', {
    as,
    body: { ...group, inspectionItemIds },
  });
const copy = (inspectionItemIds: string[], target: object = {}, as = 'userA') =>
  request('POST', '/inspection/items/copies', {
    as,
    body: {
      inspectionItemIds,
      targetEquipmentType: 'シリンジポンプ',
      targetEquipmentModel: 'TE-351',
      targetInspectionType: 'periodic',
      ...target,
    },
  });
const copiedGroup = { equipmentModel: 'TE-351', inspectionType: 'periodic' };

/** 外装点検の項目1〜3を、施設Aに用意する */
const addThreeItems = async () => {
  for (const [index, name] of ['項目1', '項目2', '項目3'].entries()) {
    await addInspectionItem(db, {
      inspectionItemId: name,
      facilityCode: 'A',
      inspectionSortNumber: index + 1,
    });
  }
};

/** 項目に、点検結果を付ける */
const addResult = async (inspectionItemId: string) => {
  await addEquipment(db, { equipmentId: 'ME-001', facilityCode: 'A' });
  await db.insert(inspectionResults).values({
    resultId: `result-${inspectionItemId}`,
    inspectionItemId,
    equipmentId: 'ME-001',
    equipmentSerialNumber: 'SN-ME-001',
    inspectionDate: '2026-04-01T01:00:00.000Z',
    userId: 'userA',
    facilityCode: 'A',
    result: 'OK',
  });
};

const countRows = (inspectionItemId: string) =>
  db.$count(
    inspectionItems,
    eq(inspectionItems.inspectionItemId, inspectionItemId),
  );

describe('追加', () => {
  it('201で作った項目を返し、自分の施設の一覧にだけ出る', async () => {
    const { status, body } = await add(newItem);

    expect(status).toBe(201);
    expect(body).toEqual({
      ...newItem,
      inspectionItemId: expect.stringMatching(UUID_V4),
    });
    const { equipmentType, equipmentModel, inspectionType, ...listed } = body;
    expect(await listItems()).toEqual([listed]);
    expect((await get(body.inspectionItemId)).body).toEqual(body);
    expect(await listItems(group, 'adminB')).toEqual([]);
  });

  it('省略できる項目は、省略しても空文字を送ってもnullになる', async () => {
    const required = {
      ...group,
      equipmentType: '輸液ポンプ',
      inspectionItemCategory: 'exterior',
      inspectionItem: '外観',
      inspectionComponentType: 'check',
    };
    const empty = {
      inspectionItemDescription: null,
      suffix: null,
      min: null,
      max: null,
      lowerLimit: null,
      upperLimit: null,
    };

    const omitted = await add(required);
    const blank = await add({
      ...required,
      inspectionItemDescription: '',
      suffix: '',
    });

    expect(omitted.status).toBe(201);
    expect(omitted.body).toMatchObject(empty);
    expect(blank.status).toBe(201);
    expect(blank.body).toMatchObject(empty);
  });

  it('同じ型番・点検の種類・区分の末尾に付く', async () => {
    await addInspectionItem(db, {
      inspectionItemId: '定期の項目',
      facilityCode: 'A',
      inspectionType: 'periodic',
      inspectionItemCategory: 'measurement',
      inspectionSortNumber: 5,
    });
    for (const inspectionItem of ['1つ目', '2つ目', '3つ目']) {
      await add({ ...newItem, inspectionItem });
    }

    expect(await listItemNames()).toEqual(['1つ目', '2つ目', '3つ目']);
    const rows = await db
      .select({ sortNumber: inspectionItems.inspectionSortNumber })
      .from(inspectionItems)
      .where(eq(inspectionItems.inspectionType, 'daily'))
      .orderBy(inspectionItems.id);
    expect(rows.map((row) => row.sortNumber)).toEqual([1, 2, 3]);
  });

  it.each([
    [
      '入力の形が数値以外なのに、数値の項目を送る',
      { inspectionComponentType: 'check', suffix: '' },
      ['min', 'max', 'lowerLimit', 'upperLimit'],
      'not_allowed',
    ],
    [
      '最小値が最大値より大きい',
      { min: 201 },
      ['min', 'max'],
      'range_reversed',
    ],
    [
      '下限値が上限値より大きい',
      { lowerLimit: 111 },
      ['lowerLimit', 'upperLimit'],
      'range_reversed',
    ],
    ['数を文字列で送る', { min: '0' }, ['min'], 'invalid_type'],
    [
      '前の値を送る',
      { inspectionType: '日常点検' },
      ['inspectionType'],
      'invalid_value',
    ],
    ['必須の項目が空', { inspectionItem: '' }, ['inspectionItem'], 'required'],
    [
      '列に入らない長さ',
      { inspectionItem: 'あ'.repeat(256) },
      ['inspectionItem'],
      'too_big',
    ],
    [
      '受け取らない項目を送る',
      { inspectionSortNumber: 1 },
      ['inspectionSortNumber'],
      'not_allowed',
    ],
  ])('%sと400で、保存しない', async (_, overrides, fields, reason) => {
    const { status, body } = await add({ ...newItem, ...overrides });

    expect(status).toBe(400);
    expect(body).toEqual({
      code: 'INVALID_INPUT',
      details: { fields: fields.map((field) => ({ field, reason })) },
    });
    expect(await listItems()).toEqual([]);
  });

  it('最小値と最大値、下限値と上限値は、同じ値でもよい', async () => {
    const { status } = await add({
      ...newItem,
      min: 5,
      max: 5,
      lowerLimit: 5,
      upperLimit: 5,
    });
    expect(status).toBe(201);
  });
});

describe('一覧と点検の種類', () => {
  it('点検の種類と型番が合う項目だけを、区分の順、並び順の順で返す', async () => {
    const rows = [
      ['警報', 'alarm', 1, {}],
      ['実測', 'measurement', 1, {}],
      ['機能', 'function', 1, {}],
      ['外装2', 'exterior', 2, {}],
      ['外装1', 'exterior', 1, {}],
      ['定期', 'exterior', 1, { inspectionType: 'periodic' }],
      ['別の型番', 'exterior', 1, { equipmentModel: 'TE-351' }],
      ['使わない項目', 'exterior', 3, { deletedAt: '2026-01-01T00:00:00Z' }],
    ] as const;
    for (const [name, category, sortNumber, rest] of rows) {
      await addInspectionItem(db, {
        inspectionItemId: name,
        facilityCode: 'A',
        inspectionItemCategory: category,
        inspectionSortNumber: sortNumber,
        ...rest,
      });
    }

    expect(await listItemNames()).toEqual([
      '外装1',
      '外装2',
      '機能',
      '実測',
      '警報',
    ]);
  });

  it('項目が無ければ、200で空の一覧を返す', async () => {
    expect(await listItems()).toEqual([]);
    const types = await request(
      'GET',
      '/inspection/items/types?equipmentModel=TE-171',
      { as: 'userA' },
    );
    expect(types).toEqual({ status: 200, body: { items: [] } });
  });

  it.each([
    ['型番が無い', 'inspectionType=daily', 'equipmentModel', 'required'],
    [
      '前の値で絞り込む',
      `equipmentModel=TE-171&inspectionType=${encodeURIComponent('日常点検')}`,
      'inspectionType',
      'invalid_value',
    ],
  ])('%sと400', async (_, query, field, reason) => {
    const { status, body } = await request(
      'GET',
      `/inspection/items?${query}`,
      { as: 'userA' },
    );
    expect(status).toBe(400);
    expect(body.details).toEqual({ fields: [{ field, reason }] });
  });

  it('点検の種類は、今使う項目があるものだけを、重複なく昇順で返す', async () => {
    const listTypes = async (as = 'userA') =>
      (
        await request('GET', '/inspection/items/types?equipmentModel=TE-171', {
          as,
        })
      ).body;
    await addThreeItems();
    await addInspectionItem(db, {
      inspectionItemId: '定期の項目',
      facilityCode: 'A',
      inspectionType: 'periodic',
    });
    await addResult('定期の項目');

    expect(await listTypes()).toEqual({ items: ['daily', 'periodic'] });
    expect(await listTypes('adminB')).toEqual({ items: [] });

    await remove('定期の項目');
    expect(await listTypes()).toEqual({ items: ['daily'] });
  });
});

describe('更新', () => {
  beforeEach(addThreeItems);

  it('同じ位置に新しいIDで作り直し、点検結果が無ければ元の行を消す', async () => {
    const { status, body } = await update('項目2', {
      inspectionItem: '変更後',
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({
      inspectionItemId: expect.stringMatching(UUID_V4),
      inspectionItem: '変更後',
      inspectionItemCategory: 'exterior',
      equipmentModel: 'TE-171',
    });
    expect(await listItemNames()).toEqual(['項目1', '変更後', '項目3']);
    expect(await countRows('項目2')).toBe(0);
  });

  it('点検結果があれば、過去の点検には、点検したときの項目が出る', async () => {
    await addResult('項目2');

    const { body } = await update('項目2', {
      inspectionItem: '変更後',
      inspectionItemCategory: 'function',
    });

    expect(body.inspectionItemId).not.toBe('項目2');
    expect(await listItemNames()).toEqual(['項目1', '項目3', '変更後']);
    const history = await request('POST', '/inspection/results/history', {
      as: 'userA',
      body: {},
    });
    expect(history.body.items).toMatchObject([
      {
        inspectionType: 'daily',
        inspectionResults: { 項目2: { result: 'OK' } },
      },
    ]);
    const details = await request('POST', '/inspection/items/details', {
      as: 'userA',
      body: { inspectionItemIds: ['項目2'] },
    });
    expect(details.body).toMatchObject([
      { inspectionItem: '項目2', inspectionItemCategory: 'exterior' },
    ]);
  });

  it('並び順の番号が重なっている前からのデータでも、位置が変わらない', async () => {
    await db.update(inspectionItems).set({ inspectionSortNumber: 1 });

    await update('項目1', { inspectionItem: '変更後' });

    expect(await listItemNames()).toEqual(['変更後', '項目2', '項目3']);
  });

  it('区分を変えると、移った先の区分の末尾に付く', async () => {
    await addInspectionItem(db, {
      inspectionItemId: '機能の項目',
      facilityCode: 'A',
      inspectionItemCategory: 'function',
    });

    await update('項目1', { inspectionItemCategory: 'function' });

    expect(await listItemNames()).toEqual([
      '項目2',
      '項目3',
      '機能の項目',
      '項目1',
    ]);
  });

  it('送らなかった項目は元のまま、nullと空文字を送った項目は空になる', async () => {
    const { body: added } = await add(newItem);

    const { body: changed } = await update(added.inspectionItemId, {
      min: 10,
      upperLimit: null,
      suffix: '',
    });

    expect(changed).toEqual({
      ...added,
      inspectionItemId: changed.inspectionItemId,
      min: 10,
      upperLimit: null,
      suffix: null,
    });
  });

  it('補足と単位がnullの項目を、取得した値のまま更新できる', async () => {
    const { body } = await get('項目1');
    expect(body).toMatchObject({
      inspectionItemDescription: null,
      suffix: null,
    });
    const {
      inspectionItemId,
      equipmentType,
      equipmentModel,
      inspectionType,
      ...fields
    } = body;

    const { status } = await update('項目1', fields);

    expect(status).toBe(200);
    expect(await listItemNames()).toEqual(['項目1', '項目2', '項目3']);
  });

  it('入力の形を数値から変えると、数値の5項目が空になる', async () => {
    const { body: added } = await add(newItem);

    const { status, body } = await update(added.inspectionItemId, {
      inspectionComponentType: 'date',
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({
      inspectionComponentType: 'date',
      suffix: null,
      min: null,
      max: null,
      lowerLimit: null,
      upperLimit: null,
    });
  });

  it.each([
    ['1つも送らない', {}, []],
    [
      '型番を送る',
      { equipmentModel: 'TE-351' },
      [{ field: 'equipmentModel', reason: 'not_allowed' }],
    ],
    [
      '今の最大値より大きい最小値だけを送る',
      { min: 201 },
      [
        { field: 'min', reason: 'range_reversed' },
        { field: 'max', reason: 'range_reversed' },
      ],
    ],
    [
      '数値以外に変えるのに、単位を送る',
      { inspectionComponentType: 'check', suffix: 'mL' },
      [{ field: 'suffix', reason: 'not_allowed' }],
    ],
  ])('%sと400で、何も変えない', async (_, fields, errors) => {
    const { body: added } = await add(newItem);

    const { status, body } = await update(added.inspectionItemId, fields);

    expect(status).toBe(400);
    expect(body).toEqual({
      code: 'INVALID_INPUT',
      details: { fields: errors },
    });
    expect((await get(added.inspectionItemId)).body).toEqual(added);
  });
});

describe('削除', () => {
  beforeEach(addThreeItems);

  it('点検結果が無い項目は、204で行ごと消える', async () => {
    const response = await remove('項目2');

    expect(response).toEqual({ status: 204, body: undefined });
    expect(await listItemNames()).toEqual(['項目1', '項目3']);
    expect((await get('項目2')).status).toBe(404);
  });

  it('点検結果がある項目は、200で返り、一覧から消えて1件の取得では読める', async () => {
    await addResult('項目2');
    const { body: before } = await get('項目2');

    const response = await remove('項目2');

    expect(response).toEqual({ status: 200, body: before });
    expect(await listItemNames()).toEqual(['項目1', '項目3']);
    expect((await get('項目2')).body).toEqual(before);
  });

  it('使わなくした項目は、更新も削除も404', async () => {
    await addResult('項目2');
    await remove('項目2');

    for (const response of [
      await remove('項目2'),
      await update('項目2', { inspectionItem: '変更後' }),
    ]) {
      expect(response).toEqual({ status: 404, body: { code: 'NOT_FOUND' } });
    }
  });

  it('施設と対象の行をロックしてから、点検結果の有無を調べる', async () => {
    const query = vi.spyOn(pg.Client.prototype, 'query');
    await remove('項目2');
    const sent = query.mock.calls.map(([config]) =>
      String((config as { text?: string } | undefined)?.text ?? config),
    );
    query.mockRestore();

    const facility = sent.findIndex((sql) => sql.includes('for no key update'));
    const item = sent.findIndex((sql) => / for update$/.test(sql));
    const result = sent.findIndex((sql) =>
      sql.includes('from "inspection_results"'),
    );
    expect(facility).toBeGreaterThan(-1);
    expect(item).toBeGreaterThan(facility);
    expect(result).toBeGreaterThan(item);
  });
});

describe('並び順の保存', () => {
  beforeEach(async () => {
    await addThreeItems();
    await addInspectionItem(db, {
      inspectionItemId: '機能の項目',
      facilityCode: 'A',
      inspectionItemCategory: 'function',
      inspectionSortNumber: 7,
    });
  });

  it('並べ替えた後の一覧を返し、番号を区分ごとに1から振る', async () => {
    // 区分の順でなくても、区分の中の順だけを見る
    const { status, body } = await reorder([
      '項目3',
      '機能の項目',
      '項目1',
      '項目2',
    ]);

    expect(status).toBe(200);
    expect(
      body.items.map((item: { inspectionItem: string }) => item.inspectionItem),
    ).toEqual(['項目3', '項目1', '項目2', '機能の項目']);
    expect(await listItems()).toEqual(body.items);
    const rows = await db.select().from(inspectionItems);
    expect(
      Object.fromEntries(
        rows.map((row) => [row.inspectionItemId, row.inspectionSortNumber]),
      ),
    ).toEqual({ 項目3: 1, 項目1: 2, 項目2: 3, 機能の項目: 1 });
  });

  it('項目に過不足があれば409で差を返し、何も変えない', async () => {
    await addResult('項目1');
    await remove('項目1');
    await addInspectionItem(db, {
      inspectionItemId: '別の型番の項目',
      facilityCode: 'A',
      equipmentModel: 'TE-351',
    });

    const { status, body } = await reorder([
      '項目3',
      '項目1',
      '別の型番の項目',
      '無い項目',
      '機能の項目',
    ]);

    expect(status).toBe(409);
    expect(body).toEqual({
      code: 'INSPECTION_ITEMS_CHANGED',
      details: {
        staleInspectionItemIds: ['項目1', '別の型番の項目', '無い項目'],
        missingInspectionItemIds: ['項目2'],
      },
    });
    expect(await listItemNames()).toEqual(['項目2', '項目3', '機能の項目']);
  });

  it('同じ項目を2回送ると400', async () => {
    const { status, body } = await reorder(['項目1', '項目1']);

    expect(status).toBe(400);
    expect(body.details).toEqual({
      fields: [{ field: 'inspectionItemIds', reason: 'invalid_value' }],
    });
  });
});

describe('複製', () => {
  beforeEach(addThreeItems);

  it('指定した項目だけを写し、写し元は変わらない', async () => {
    const { body: source } = await add(newItem);
    const before = await listItems();

    const { status, body } = await copy(['項目1', source.inspectionItemId]);

    expect(status).toBe(201);
    expect(body.items).toEqual([
      expect.objectContaining({ inspectionItem: '項目1' }),
      {
        ...source,
        equipmentType: 'シリンジポンプ',
        equipmentModel: 'TE-351',
        inspectionType: 'periodic',
        inspectionItemId: expect.stringMatching(UUID_V4),
      },
    ]);
    expect(body.items[1].inspectionItemId).not.toBe(source.inspectionItemId);
    expect(await listItemNames(copiedGroup)).toEqual(['項目1', '流量']);
    expect(await listItems()).toEqual(before);
  });

  it('写し先に項目があれば、区分ごとの末尾に足す', async () => {
    for (const [name, category] of [
      ['前からの外装', 'exterior'],
      ['前からの機能', 'function'],
    ] as const) {
      await addInspectionItem(db, {
        inspectionItemId: name,
        facilityCode: 'A',
        ...copiedGroup,
        inspectionType: 'periodic',
        inspectionItemCategory: category,
        inspectionSortNumber: 4,
      });
    }

    await copy(['項目1', '項目2']);

    expect(await listItemNames(copiedGroup)).toEqual([
      '前からの外装',
      '項目1',
      '項目2',
      '前からの機能',
    ]);
  });

  it('写せない項目が混ざっていれば、400でそのIDを返し、何も写さない', async () => {
    await addInspectionItem(db, {
      inspectionItemId: 'Bの項目',
      facilityCode: 'B',
    });
    await addResult('項目2');
    await remove('項目2');

    const { status, body } = await copy([
      '項目1',
      '項目2',
      'Bの項目',
      '無い項目',
    ]);

    expect(status).toBe(400);
    expect(body).toEqual({
      code: 'INSPECTION_ITEM_UNAVAILABLE',
      details: { inspectionItemIds: ['項目2', 'Bの項目', '無い項目'] },
    });
    expect(await listItems(copiedGroup)).toEqual([]);
  });
});

it('IDを指定すると、その項目の詳細だけを返す', async () => {
  await addThreeItems();
  const { status, body } = await request('POST', '/inspection/items/details', {
    as: 'userA',
    body: { inspectionItemIds: ['項目1', '項目3'] },
  });

  expect(status).toBe(200);
  expect(
    body
      .map((row: { inspectionItemId: string }) => row.inspectionItemId)
      .toSorted(),
  ).toEqual(['項目1', '項目3']);
});

it('他の施設の項目は、読むことも変えることもできない', async () => {
  await addThreeItems();
  const as = 'adminB';
  const details = await request('POST', '/inspection/items/details', {
    as,
    body: { inspectionItemIds: ['項目1'] },
  });

  expect(details.status).toBe(404);
  expect((await get('項目1', as)).status).toBe(404);
  expect((await update('項目1', { inspectionItem: 'x' }, as)).status).toBe(404);
  expect((await remove('項目2', as)).status).toBe(404);
  expect((await reorder(['項目3', '項目2', '項目1'], as)).status).toBe(409);
  expect((await copy(['項目1'], {}, as)).status).toBe(400);
  expect(await listItemNames()).toEqual(['項目1', '項目2', '項目3']);
});
