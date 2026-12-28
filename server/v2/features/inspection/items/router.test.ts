import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Variables } from '~/server/v2/auth/middleware';
import { errorHandler } from '~/server/v2/lib/error-handler';
import { addInspectionItem } from './add/usecase';
import { copyInspectionItems } from './copy/usecase';
import { deleteInspectionItem } from './delete/usecase';
import { getInspectionItem } from './get/usecase';
import { listInspectionItems } from './list/usecase';
import { listInspectionItemDetails } from './list-details/usecase';
import { listInspectionTypes } from './list-types/usecase';
import { reorderInspectionItems } from './reorder/usecase';
import itemsRouter from './router';
import { updateInspectionItem } from './update/usecase';

vi.mock('./add/usecase');
vi.mock('./copy/usecase');
vi.mock('./delete/usecase');
vi.mock('./get/usecase');
vi.mock('./list/usecase');
vi.mock('./list-details/usecase');
vi.mock('./list-types/usecase');
vi.mock('./reorder/usecase');
vi.mock('./update/usecase');

const app = new Hono<{ Variables: Variables }>()
  .use('*', async (c, next) => {
    c.set('facilityCode', 'FAC001');
    await next();
  })
  .route('/items', itemsRouter)
  .onError(errorHandler);

const send = async (method: string, path: string, body?: object) => {
  const res = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : undefined };
};

const fields = {
  inspectionItemCategory: 'exterior',
  inspectionItem: '外観',
  inspectionComponentType: 'check',
} as const;
const item = {
  ...fields,
  inspectionItemId: 'ITEM-001',
  equipmentType: '輸液ポンプ',
  equipmentModel: 'TE-171',
  inspectionType: 'daily',
  inspectionItemDescription: null,
  suffix: null,
  min: null,
  max: null,
  lowerLimit: null,
  upperLimit: null,
} as const;
const key = { facilityCode: 'FAC001', inspectionItemId: 'ITEM-001' };

beforeEach(() => {
  vi.resetAllMocks();
});

describe('inspection/items router', () => {
  it('GET / は、クエリの条件と施設を渡し、200で一覧を返す', async () => {
    vi.mocked(listInspectionItems).mockResolvedValue({ items: [item] });

    expect(
      await send('GET', '/items?equipmentModel=TE-171&inspectionType=daily'),
    ).toEqual({ status: 200, body: { items: [item] } });
    expect(listInspectionItems).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      equipmentModel: 'TE-171',
      inspectionType: 'daily',
    });
  });

  it('GET /types は、1件の取得ではなく点検の種類の一覧を返す', async () => {
    vi.mocked(listInspectionTypes).mockResolvedValue({ items: ['daily'] });

    expect(await send('GET', '/items/types?equipmentModel=TE-171')).toEqual({
      status: 200,
      body: { items: ['daily'] },
    });
    expect(listInspectionTypes).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      equipmentModel: 'TE-171',
    });
    expect(getInspectionItem).not.toHaveBeenCalled();
  });

  it('GET /:inspectionItemId は、200で1件を返す', async () => {
    vi.mocked(getInspectionItem).mockResolvedValue(item);

    expect(await send('GET', '/items/ITEM-001')).toEqual({
      status: 200,
      body: item,
    });
    expect(getInspectionItem).toHaveBeenCalledWith(key);
  });

  it('POST / は、201で作った項目を返す', async () => {
    vi.mocked(addInspectionItem).mockResolvedValue(item);
    const body = {
      ...fields,
      equipmentType: '輸液ポンプ',
      equipmentModel: 'TE-171',
      inspectionType: 'daily',
    };

    expect(await send('POST', '/items', body)).toEqual({
      status: 201,
      body: item,
    });
    expect(addInspectionItem).toHaveBeenCalledWith({
      ...body,
      facilityCode: 'FAC001',
    });
  });

  it('PATCH /:inspectionItemId は、送った項目だけを渡し、200で作り直した項目を返す', async () => {
    vi.mocked(updateInspectionItem).mockResolvedValue(item);

    expect(
      await send('PATCH', '/items/ITEM-001', { inspectionItem: '外観' }),
    ).toEqual({ status: 200, body: item });
    expect(updateInspectionItem).toHaveBeenCalledWith({
      ...key,
      fields: { inspectionItem: '外観' },
    });
  });

  it.each([
    ['行を消したら204で本文なし', null, 204, undefined],
    ['論理削除したら200でその項目', item, 200, item],
  ])('DELETE /:inspectionItemId は、%s', async (_, retired, status, body) => {
    vi.mocked(deleteInspectionItem).mockResolvedValue(retired);

    expect(await send('DELETE', '/items/ITEM-001')).toEqual({ status, body });
    expect(deleteInspectionItem).toHaveBeenCalledWith(key);
  });

  it('POST /copies は、201で作った項目の一覧を返す', async () => {
    vi.mocked(copyInspectionItems).mockResolvedValue({ items: [item] });
    const body = {
      inspectionItemIds: ['ITEM-001'],
      targetEquipmentType: '輸液ポンプ',
      targetEquipmentModel: 'TE-351',
      targetInspectionType: 'periodic',
    };

    expect(await send('POST', '/items/copies', body)).toEqual({
      status: 201,
      body: { items: [item] },
    });
    expect(copyInspectionItems).toHaveBeenCalledWith({
      ...body,
      facilityCode: 'FAC001',
    });
  });

  it('PUT /order は、200で並べ替えた後の一覧を返す', async () => {
    vi.mocked(reorderInspectionItems).mockResolvedValue({ items: [item] });
    const body = {
      equipmentModel: 'TE-171',
      inspectionType: 'daily',
      inspectionItemIds: ['ITEM-001'],
    };

    expect(await send('PUT', '/items/order', body)).toEqual({
      status: 200,
      body: { items: [item] },
    });
    expect(reorderInspectionItems).toHaveBeenCalledWith({
      ...body,
      facilityCode: 'FAC001',
    });
  });

  it('POST /details は、1件も無ければ404', async () => {
    vi.mocked(listInspectionItemDetails).mockResolvedValue([]);

    expect(
      await send('POST', '/items/details', { inspectionItemIds: ['無い'] }),
    ).toEqual({ status: 404, body: { code: 'NOT_FOUND' } });
  });

  it.each([
    ['GET', '/items', undefined, listInspectionItems],
    ['GET', '/items/types', undefined, listInspectionTypes],
    ['POST', '/items', {}, addInspectionItem],
    ['PATCH', '/items/ITEM-001', {}, updateInspectionItem],
    ['POST', '/items/copies', {}, copyInspectionItems],
    ['PUT', '/items/order', {}, reorderInspectionItems],
    [
      'POST',
      '/items/details',
      { inspectionItemIds: [] },
      listInspectionItemDetails,
    ],
  ])('%s %s は、必須の入力が無ければ400で、usecaseを呼ばない', async (method, path, body, usecase) => {
    const res = await send(method, path, body);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('INVALID_INPUT');
    expect(usecase).not.toHaveBeenCalled();
  });

  it('予期しないエラーは、500でINTERNALを返す', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getInspectionItem).mockRejectedValue(new Error('DB接続エラー'));

    expect(await send('GET', '/items/ITEM-001')).toEqual({
      status: 500,
      body: { code: 'INTERNAL' },
    });
  });
});
