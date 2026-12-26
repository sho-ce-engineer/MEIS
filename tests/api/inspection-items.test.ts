import { beforeEach, describe, expect, it } from 'vitest';
import { addInspectionItem, addTwoFacilities } from '../support/seed';
import { startApi } from '../support/startApi';

const { db, request } = await startApi();

beforeEach(() => addTwoFacilities(db));

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const target = { equipmentModel: 'TE-171', inspectionType: '日常点検' };
const newItem = {
  ...target,
  equipmentType: '輸液ポンプ',
  inspectionItemCategory: '実測点検',
  inspectionItem: '流量',
  inspectionItemDescription: '100mL/hで測る',
  inspectionComponentType: 'InspectionCustomNumber',
  suffix: 'mL/h',
  min: 0,
  max: 200,
  lowerLimit: 90.5,
  upperLimit: 110,
};

const listItems = async (body: object = target, as = 'userA') => {
  const response = await request('POST', '/inspection/items/list', {
    as,
    body,
  });
  return (response.status === 200 ? response.body : []) as Record<
    string,
    unknown
  >[];
};
const listItemNames = async (body?: object, as?: string) =>
  (await listItems(body, as)).map((item) => item.inspectionItem);

it('追加した項目が、自分の施設の一覧にだけ出る', async () => {
  const { status } = await request('POST', '/inspection/items', {
    as: 'userA',
    body: newItem,
  });

  expect(status).toBe(200);
  const [item] = await listItems();
  expect(item).toMatchObject({
    inspectionItem: '流量',
    inspectionItemDescription: '100mL/hで測る',
    suffix: 'mL/h',
  });
  expect(Number(item?.max)).toBe(200);
  expect(Number(item?.lowerLimit)).toBe(90.5);
  expect(await listItemNames(target, 'adminB')).toEqual([]);
});

it('同じ区分に追加すると、並びの末尾に付く', async () => {
  for (const inspectionItem of ['1つ目', '2つ目', '3つ目']) {
    await request('POST', '/inspection/items', {
      as: 'userA',
      body: { ...newItem, inspectionItem },
    });
  }

  expect(await listItemNames()).toEqual(['1つ目', '2つ目', '3つ目']);
});

it('一覧は、点検の種類と型番が合う項目だけを、区分の順、並び順の順で返す', async () => {
  const rows = [
    ['警報', '警報点検', 1, {}],
    ['実測', '実測点検', 1, {}],
    ['機能', '機能点検', 1, {}],
    ['外装2', '外装点検', 2, {}],
    ['外装1', '外装点検', 1, {}],
    ['定期', '外装点検', 1, { inspectionType: '定期点検' }],
    ['別の型番', '外装点検', 1, { equipmentModel: 'TE-351' }],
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

  const types = await request('POST', '/inspection/items/types', {
    as: 'userA',
    body: { equipmentModel: 'TE-171' },
  });
  expect(
    types.body
      .map((row: { inspectionType: string }) => row.inspectionType)
      .toSorted(),
  ).toEqual(['定期点検', '日常点検'].toSorted());
});

describe('変更と削除', () => {
  beforeEach(async () => {
    for (const [index, name] of ['項目1', '項目2', '項目3'].entries()) {
      await addInspectionItem(db, {
        inspectionItemId: name,
        facilityCode: 'A',
        inspectionSortNumber: index + 1,
      });
    }
  });

  const updateBody = {
    ...newItem,
    inspectionItemId: '項目1',
    inspectionItemCategory: '外装点検',
    inspectionItem: '変更後',
    inspectionSortNumber: 1,
  };

  it('更新した内容が一覧に出る', async () => {
    const { status } = await request('PUT', '/inspection/items', {
      as: 'userA',
      body: updateBody,
    });

    expect(status).toBe(200);
    expect(await listItemNames()).toEqual(['変更後', '項目2', '項目3']);
  });

  it('更新で空にした数値と、送らなかった数値は、nullになる', async () => {
    const { body: added } = await request('POST', '/inspection/items', {
      as: 'userA',
      body: newItem,
    });
    const { upperLimit: _, ...rest } = newItem;
    await request('PUT', '/inspection/items', {
      as: 'userA',
      body: {
        ...rest,
        inspectionItemId: added.inspectionItemId,
        inspectionSortNumber: 1,
        min: '10',
        lowerLimit: null,
      },
    });

    const item = (await listItems()).find(
      ({ inspectionItemId }) => inspectionItemId === added.inspectionItemId,
    );
    expect(Number(item?.min)).toBe(10);
    expect(Number(item?.max)).toBe(200);
    expect(item).toMatchObject({ lowerLimit: null, upperLimit: null });
  });

  it('IDを指定すると、その項目の詳細だけを返す', async () => {
    const { status, body } = await request(
      'POST',
      '/inspection/items/details',
      {
        as: 'userA',
        body: { inspectionItemIds: ['項目1', '項目3'] },
      },
    );

    expect(status).toBe(200);
    expect(
      body
        .map((row: { inspectionItemId: string }) => row.inspectionItemId)
        .toSorted(),
    ).toEqual(['項目1', '項目3'].toSorted());
  });

  it('削除した項目だけが一覧から消える', async () => {
    const { status } = await request('DELETE', '/inspection/items', {
      as: 'userA',
      body: { inspectionItemId: '項目2' },
    });

    expect(status).toBe(204);
    expect(await listItemNames()).toEqual(['項目1', '項目3']);
  });

  it('保存した並び順が一覧に反映される', async () => {
    const { status } = await request('PUT', '/inspection/items/sorted', {
      as: 'userA',
      body: {
        updatedItems: {
          外装点検: ['項目3', '項目1', '項目2'].map((inspectionItemId) => ({
            inspectionItemId,
          })),
        },
      },
    });

    expect(status).toBe(204);
    expect(await listItemNames()).toEqual(['項目3', '項目1', '項目2']);
  });

  it('並び順は、区分ごとに1から振り直される', async () => {
    await request('PUT', '/inspection/items/sorted', {
      as: 'userA',
      body: {
        updatedItems: {
          外装点検: [
            { inspectionItemId: '項目3' },
            { inspectionItemId: '項目1' },
          ],
          機能点検: [{ inspectionItemId: '項目2' }],
        },
      },
    });

    const sortNumbers = (await listItems()).map((item) => [
      item.inspectionItemId,
      item.inspectionSortNumber,
    ]);
    expect(Object.fromEntries(sortNumbers)).toEqual({
      項目3: 1,
      項目1: 2,
      項目2: 1,
    });
  });

  it('複製すると写し先に同じ項目ができ、写し元は変わらない', async () => {
    const { status } = await request('POST', '/inspection/items/copy', {
      as: 'userA',
      body: {
        baseInspectionData: {
          baseEquipmentType: '輸液ポンプ',
          baseEquipmentModel: 'TE-171',
          baseInspectionType: '日常点検',
        },
        targetInspectionData: {
          targetEquipmentType: 'シリンジポンプ',
          targetEquipmentModel: 'TE-351',
          targetInspectionType: '定期点検',
        },
      },
    });

    expect(status).toBe(204);
    expect(
      await listItemNames({
        equipmentModel: 'TE-351',
        inspectionType: '定期点検',
      }),
    ).toEqual(['項目1', '項目2', '項目3']);
    expect(await listItemNames()).toEqual(['項目1', '項目2', '項目3']);
  });

  it('複製した項目は、数値と単位も写し元と同じになる', async () => {
    await request('POST', '/inspection/items', { as: 'userA', body: newItem });
    await request('POST', '/inspection/items/copy', {
      as: 'userA',
      body: {
        baseInspectionData: {
          baseEquipmentType: '輸液ポンプ',
          baseEquipmentModel: 'TE-171',
          baseInspectionType: '日常点検',
        },
        targetInspectionData: {
          targetEquipmentType: '輸液ポンプ',
          targetEquipmentModel: 'TE-351',
          targetInspectionType: '日常点検',
        },
      },
    });

    const source = (await listItems()).at(-1);
    const copied = (
      await listItems({ ...target, equipmentModel: 'TE-351' })
    ).at(-1);
    expect(copied?.inspectionItem).toBe('流量');
    expect(copied).toEqual({
      ...source,
      inspectionItemId: copied?.inspectionItemId,
    });
    expect(copied?.inspectionItemId).not.toBe(source?.inspectionItemId);
    expect(copied?.inspectionItemId).toMatch(UUID_V4);
  });

  it('他の施設の項目は、読むことも変えることもできない', async () => {
    const as = 'adminB';
    const details = await request('POST', '/inspection/items/details', {
      as,
      body: { inspectionItemIds: ['項目1'] },
    });
    const update = await request('PUT', '/inspection/items', {
      as,
      body: updateBody,
    });
    await request('DELETE', '/inspection/items', {
      as,
      body: { inspectionItemId: '項目2' },
    });
    await request('PUT', '/inspection/items/sorted', {
      as,
      body: { updatedItems: { 外装点検: [{ inspectionItemId: '項目3' }] } },
    });

    expect(details.status).toBe(404);
    expect(update.status).toBe(404);
    expect(await listItemNames()).toEqual(['項目1', '項目2', '項目3']);
  });
});
