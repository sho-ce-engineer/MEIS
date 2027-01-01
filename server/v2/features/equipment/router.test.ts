import { Readable } from 'node:stream';
import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatabaseError, DrizzleQueryError } from '~/server/db';
import type { Variables } from '~/server/v2/auth/middleware';

const listEquipmentTypesMock = vi.fn();
const listEquipmentManufacturersMock = vi.fn();
const listEquipmentIdsMock = vi.fn();
const listEquipmentModelsMock = vi.fn();
const getEquipmentMock = vi.fn();
const addEquipmentMock = vi.fn();
const updateEquipmentMock = vi.fn();
const importEquipmentMock = vi.fn();
const listEquipmentMock = vi.fn();
const sampleLedgerFileExistsMock = vi.fn();
const createSampleLedgerReadStreamMock = vi.fn();

vi.mock('./list-types/usecase', () => ({
  listEquipmentTypes: (...args: unknown[]) => listEquipmentTypesMock(...args),
}));

vi.mock('./list-manufacturers/usecase', () => ({
  listEquipmentManufacturers: (...args: unknown[]) =>
    listEquipmentManufacturersMock(...args),
}));

vi.mock('./list-ids/usecase', () => ({
  listEquipmentIds: (...args: unknown[]) => listEquipmentIdsMock(...args),
}));

vi.mock('./list-models/usecase', () => ({
  listEquipmentModels: (...args: unknown[]) => listEquipmentModelsMock(...args),
}));

vi.mock('./get/usecase', () => ({
  getEquipment: (...args: unknown[]) => getEquipmentMock(...args),
}));

vi.mock('./add/usecase', () => ({
  addEquipment: (...args: unknown[]) => addEquipmentMock(...args),
}));

vi.mock('./update/usecase', () => ({
  updateEquipment: (...args: unknown[]) => updateEquipmentMock(...args),
}));

vi.mock('./import/usecase', () => ({
  importEquipment: (...args: unknown[]) => importEquipmentMock(...args),
}));

vi.mock('./list/usecase', () => ({
  listEquipment: (...args: unknown[]) => listEquipmentMock(...args),
}));

vi.mock('./download-sample/usecase', () => ({
  sampleLedgerFileExists: () => sampleLedgerFileExistsMock(),
  createSampleLedgerReadStream: () => createSampleLedgerReadStreamMock(),
}));

async function buildAppWithFacilityCode(facilityCode: string) {
  const { default: equipmentRouter } = await import('./router');

  const { errorHandler } = await import('~/server/v2/lib/error-handler');
  const app = new Hono<{ Variables: Variables }>()
    .use('*', async (c, next) => {
      c.set('facilityCode', facilityCode);
      await next();
    })
    .route('/equipment', equipmentRouter)
    .onError(errorHandler);

  return app;
}

describe('equipment router: GET /download-sample-xlsx-ledger', () => {
  beforeEach(() => {
    vi.resetModules();
    sampleLedgerFileExistsMock.mockReset();
    createSampleLedgerReadStreamMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('認証済み・ファイルが存在する場合、200でxlsxファイルを返す', async () => {
    sampleLedgerFileExistsMock.mockReturnValue(true);
    createSampleLedgerReadStreamMock.mockReturnValue(
      Readable.from([Buffer.from('dummy xlsx content')]),
    );

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/download-sample-xlsx-ledger');

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="sample.xlsx"',
    );

    const body = new Uint8Array(await res.arrayBuffer());
    expect(body.length).toBeGreaterThan(0);
  });

  it('サンプルファイルが存在しない場合、404になる', async () => {
    sampleLedgerFileExistsMock.mockReturnValue(false);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/download-sample-xlsx-ledger');

    expect(res.status).toBe(404);
    expect(createSampleLedgerReadStreamMock).not.toHaveBeenCalled();
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request('/equipment/download-sample-xlsx-ledger');

    expect(res.status).toBe(401);
  });
});

describe.each([
  {
    path: '/equipment/ids',
    mock: listEquipmentIdsMock,
    query: '',
    params: {},
  },
  {
    path: '/equipment/types',
    mock: listEquipmentTypesMock,
    query: '',
    params: {},
  },
  {
    path: '/equipment/manufacturers',
    mock: listEquipmentManufacturersMock,
    query: '',
    params: {},
  },
  {
    path: '/equipment/models',
    mock: listEquipmentModelsMock,
    query: 'equipmentType=人工呼吸器',
    params: { equipmentType: '人工呼吸器' },
  },
])('equipment router: 候補の一覧 GET $path', ({
  path,
  mock,
  query,
  params,
}) => {
  beforeEach(() => {
    vi.resetModules();
    mock.mockReset();
    mock.mockResolvedValue({ items: ['A', 'B'] });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('稼働状況を省略した場合、稼働中だけを条件にした結果を200で返す', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(`${path}?${query}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: ['A', 'B'] });
    expect(mock).toHaveBeenCalledWith({
      ...params,
      facilityCode: 'FAC001',
      equipmentIsActive: [true],
    });
  });

  it.each([
    ['equipmentIsActive=false', [false]],
    ['equipmentIsActive=true&equipmentIsActive=false', [true, false]],
  ])('稼働状況を%sで指定できる', async (statusQuery, equipmentIsActive) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(`${path}?${query}&${statusQuery}`);

    expect(res.status).toBe(200);
    expect(mock).toHaveBeenCalledWith({
      ...params,
      facilityCode: 'FAC001',
      equipmentIsActive,
    });
  });

  it.each([
    [
      '決まった値に無い稼働状況',
      'equipmentIsActive=active',
      'equipmentIsActive',
    ],
    ['決まりに無い条件', 'search=A', 'search'],
  ])('%sの場合、400になる', async (_, invalidQuery, field) => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(`${path}?${query}&${invalidQuery}`);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({
      code: 'INVALID_INPUT',
      details: { fields: [{ field }] },
    });
    expect(mock).not.toHaveBeenCalled();
  });

  it('DBエラーの場合、500とINTERNALになる', async () => {
    mock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(`${path}?${query}`);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
  });

  it('POSTでは404になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(path, { method: 'POST' });

    expect(res.status).toBe(404);
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request(`${path}?${query}`);

    expect(res.status).toBe(401);
    expect(mock).not.toHaveBeenCalled();
  });
});

describe('equipment router: GET /models の種別', () => {
  it.each([
    '/equipment/models',
    '/equipment/models?equipmentType=',
  ])('%sは、種別が無いので400になる', async (path) => {
    listEquipmentModelsMock.mockReset();

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request(path);

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: { fields: [{ field: 'equipmentType', reason: 'required' }] },
    });
    expect(listEquipmentModelsMock).not.toHaveBeenCalled();
  });
});

describe('equipment router: GET /id/:equipmentId', () => {
  beforeEach(() => {
    vi.resetModules();
    getEquipmentMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('認証済み・DB正常応答の場合、200でgetEquipmentの結果を返す', async () => {
    getEquipmentMock.mockResolvedValue({ equipmentId: 'EQ001' });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/id/EQ001');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ equipmentId: 'EQ001' });
    expect(getEquipmentMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      equipmentId: 'EQ001',
    });
  });

  it('該当する機器が無い場合、404とNOT_FOUNDになる', async () => {
    const { AppError } = await import('~/server/v2/lib/app-error');
    getEquipmentMock.mockRejectedValue(new AppError({ code: 'NOT_FOUND' }));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/id/EQ001');

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ code: 'NOT_FOUND' });
  });

  it('DBエラーの場合、500とINTERNALになる', async () => {
    getEquipmentMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/id/EQ001');

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request('/equipment/id/EQ001');

    expect(res.status).toBe(401);
    expect(getEquipmentMock).not.toHaveBeenCalled();
  });
});

describe('equipment router: POST /add', () => {
  const validBody = {
    equipmentId: 'EQ001',
    equipmentName: '人工呼吸器A',
  };

  beforeEach(() => {
    vi.resetModules();
    addEquipmentMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('認証済み・バリデーション成功・DB正常応答の場合、204を返す', async () => {
    addEquipmentMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(addEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        equipmentId: 'EQ001',
        equipmentName: '人工呼吸器A',
        facilityCode: 'FAC001',
      }),
    );
  });

  it('購入日がyyyy-MM-ddの場合、日本時間の0時にしてaddEquipmentへ渡す', async () => {
    addEquipmentMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validBody, acquisitionDate: '2026-10-15' }),
    });

    expect(res.status).toBe(204);
    expect(addEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({ acquisitionDate: '2026-10-14T15:00:00.000Z' }),
    );
  });

  it('購入日が受け付けない形の場合、400になり登録しない', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validBody, acquisitionDate: '令和8年' }),
    });

    expect(res.status).toBe(400);
    expect(addEquipmentMock).not.toHaveBeenCalled();
  });

  it('一意制約違反（23505）の場合、409になる', async () => {
    const pgError = new DatabaseError(
      'duplicate key value violates unique constraint',
      0,
      'error',
    );
    pgError.code = '23505';
    addEquipmentMock.mockRejectedValue(
      new DrizzleQueryError('insert into equipment_ledger...', [], pgError),
    );

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(409);
  });

  it('認証済み・バリデーション成功・その他のDBエラーの場合、500になる', async () => {
    addEquipmentMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('equipment_idが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentName: '人工呼吸器A' }),
    });

    expect(res.status).toBe(400);
    expect(addEquipmentMock).not.toHaveBeenCalled();
  });

  it('equipment_nameが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ equipmentId: 'EQ001' }),
    });

    expect(res.status).toBe(400);
    expect(addEquipmentMock).not.toHaveBeenCalled();
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request('/equipment/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(401);
    expect(addEquipmentMock).not.toHaveBeenCalled();
  });
});

describe('equipment router: PUT /update', () => {
  const validBody = {
    updatedItem: {
      equipmentId: 'EQ001',
      equipmentName: '人工呼吸器A',
    },
  };

  beforeEach(() => {
    vi.resetModules();
    updateEquipmentMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('認証済み・バリデーション成功・DB正常応答の場合、204を返す', async () => {
    updateEquipmentMock.mockResolvedValue({
      equipmentId: 'EQ001',
      equipmentName: '人工呼吸器A',
    });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(updateEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        equipmentId: 'EQ001',
        equipmentName: '人工呼吸器A',
        facilityCode: 'FAC001',
      }),
    );
  });

  it('任意項目がnull（台帳で未入力の項目）の場合も、204でそのままupdateEquipmentへ渡す', async () => {
    updateEquipmentMock.mockResolvedValue({ equipmentId: 'EQ001' });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        updatedItem: {
          equipmentId: 'EQ001',
          equipmentName: '人工呼吸器A',
          equipmentSerialNumber: null,
          equipmentMaintenanceContract: null,
          acquisitionDate: null,
        },
      }),
    });

    expect(res.status).toBe(204);
    expect(updateEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        equipmentSerialNumber: null,
        equipmentMaintenanceContract: null,
        acquisitionDate: null,
      }),
    );
  });

  it('該当するレコードが無い場合、404になる', async () => {
    updateEquipmentMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(404);
  });

  it('認証済み・バリデーション成功・DBエラーの場合、500になる', async () => {
    updateEquipmentMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('updatedItem.equipment_idが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        updatedItem: { equipmentName: '人工呼吸器A' },
      }),
    });

    expect(res.status).toBe(400);
    expect(updateEquipmentMock).not.toHaveBeenCalled();
  });

  it('updatedItem.equipment_nameが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        updatedItem: { equipmentId: 'EQ001' },
      }),
    });

    expect(res.status).toBe(400);
    expect(updateEquipmentMock).not.toHaveBeenCalled();
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request('/equipment/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(401);
    expect(updateEquipmentMock).not.toHaveBeenCalled();
  });
});

describe('equipment router: POST /import', () => {
  const validBody = {
    ledgerData: [{ equipmentId: 'EQ001', equipmentName: '人工呼吸器A' }],
  };

  beforeEach(() => {
    vi.resetModules();
    importEquipmentMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('認証済み・バリデーション成功・DB正常応答の場合、204を返す', async () => {
    importEquipmentMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(204);
    expect(importEquipmentMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      ledgerData: [
        expect.objectContaining({
          equipmentId: 'EQ001',
          equipmentName: '人工呼吸器A',
        }),
      ],
    });
  });

  it('購入日が年だけ・年月だけの行は、その年の1月1日・その月の1日の日本時間0時にしてimportEquipmentへ渡す', async () => {
    importEquipmentMock.mockResolvedValue(undefined);

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ledgerData: [
          {
            equipmentId: 'EQ001',
            equipmentName: '人工呼吸器A',
            acquisitionDate: '2026',
          },
          {
            equipmentId: 'EQ002',
            equipmentName: '人工呼吸器B',
            acquisitionDate: '2026年4月',
          },
        ],
      }),
    });

    expect(res.status).toBe(204);
    expect(importEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        ledgerData: [
          expect.objectContaining({
            acquisitionDate: '2025-12-31T15:00:00.000Z',
          }),
          expect.objectContaining({
            acquisitionDate: '2026-03-31T15:00:00.000Z',
          }),
        ],
      }),
    );
  });

  it('購入日が受け付けない形の行が1行でもある場合、400になり取り込まない', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ledgerData: [
          {
            equipmentId: 'EQ001',
            equipmentName: '人工呼吸器A',
            acquisitionDate: '2026',
          },
          {
            equipmentId: 'EQ002',
            equipmentName: '人工呼吸器B',
            acquisitionDate: '令和8年',
          },
        ],
      }),
    });

    expect(res.status).toBe(400);
    expect(importEquipmentMock).not.toHaveBeenCalled();
  });

  it('トランザクションが失敗した場合、500になる', async () => {
    importEquipmentMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(500);
  });

  it('ledgerData内のequipment_idが無い場合、400になる', async () => {
    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ledgerData: [{ equipmentName: '人工呼吸器A' }],
      }),
    });

    expect(res.status).toBe(400);
    expect(importEquipmentMock).not.toHaveBeenCalled();
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request('/equipment/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validBody),
    });

    expect(res.status).toBe(401);
    expect(importEquipmentMock).not.toHaveBeenCalled();
  });
});

describe('equipment router: POST /ledger', () => {
  beforeEach(() => {
    vi.resetModules();
    listEquipmentMock.mockReset();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('認証済み・パラメータ省略時、デフォルト値でlistEquipmentの結果を返す', async () => {
    listEquipmentMock.mockResolvedValue({
      items: [{ equipmentId: 'EQ001' }],
      total: 1,
    });

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      items: [{ equipmentId: 'EQ001' }],
      total: 1,
    });
    expect(listEquipmentMock).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      page: 1,
      itemsPerPage: 10,
      sortRow: 'equipmentId',
      sortOrder: 'asc',
      search: undefined,
      filterCriteria: {},
    });
  });

  it('不正なsortRow・sortOrderが渡された場合、デフォルトにフォールバックする', async () => {
    listEquipmentMock.mockResolvedValue({ items: [], total: 0 });

    const app = await buildAppWithFacilityCode('FAC001');
    await app.request('/equipment/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sortRow: 'malicious_column',
        sortOrder: 'invalid',
      }),
    });

    expect(listEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sortRow: 'equipmentId',
        sortOrder: 'asc',
      }),
    );
  });

  it('page・itemsPerPage・search・filterCriteriaが指定通り渡される', async () => {
    listEquipmentMock.mockResolvedValue({ items: [], total: 0 });

    const app = await buildAppWithFacilityCode('FAC001');
    await app.request('/equipment/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        page: 2,
        itemsPerPage: 5,
        search: 'Pump',
        filterCriteria: { equipmentType: 'Emergency' },
      }),
    });

    expect(listEquipmentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 2,
        itemsPerPage: 5,
        search: 'Pump',
        filterCriteria: { equipmentType: 'Emergency' },
      }),
    );
  });

  it('DBエラーの場合、500になる', async () => {
    listEquipmentMock.mockRejectedValue(new Error('DB接続エラー'));

    const app = await buildAppWithFacilityCode('FAC001');
    const res = await app.request('/equipment/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(500);
  });

  it('未認証の場合、401になる（authMiddlewareとの配線確認）', async () => {
    process.env.SECRET_KEY = 'test-secret-key';

    const { authMiddleware } = await import('~/server/v2/auth/middleware');
    const { default: equipmentRouter } = await import('./router');

    const app = new Hono<{ Variables: Variables }>()
      .use('*', authMiddleware)
      .route('/equipment', equipmentRouter);

    const res = await app.request('/equipment/ledger', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(401);
    expect(listEquipmentMock).not.toHaveBeenCalled();
  });
});
