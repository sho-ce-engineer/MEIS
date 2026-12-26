import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { stream } from 'hono/streaming';
import { DatabaseError, DrizzleQueryError } from '~/server/db';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { addEquipmentRequestSchema } from './add/request-schema';
import { addEquipment } from './add/usecase';
import {
  createSampleLedgerReadStream,
  sampleLedgerFileExists,
} from './download-sample/usecase';
import { getEquipmentRequestSchema } from './get/request-schema';
import { getEquipment } from './get/usecase';
import { importEquipmentRequestSchema } from './import/request-schema';
import { importEquipment } from './import/usecase';
import { listEquipmentRequestSchema } from './list/request-schema';
import {
  type FilterCriteria,
  listEquipment,
  type SortOrder,
  type SortRow,
} from './list/usecase';
import { listEquipmentIds } from './list-ids/usecase';
import { listEquipmentManufacturers } from './list-manufacturers/usecase';
import { listEquipmentModelsRequestSchema } from './list-models/request-schema';
import { listEquipmentModels } from './list-models/usecase';
import { listEquipmentTypes } from './list-types/usecase';
import { updateEquipmentRequestSchema } from './update/request-schema';
import { updateEquipment } from './update/usecase';

const ALLOWED_SORT_KEYS: SortRow[] = [
  'equipmentId',
  'equipmentType',
  'equipmentManufacturer',
  'equipmentName',
  'equipmentModel',
  'equipmentSerialNumber',
  'acquisitionDate',
];

const app = new Hono<{ Variables: Variables }>()
  .post(
    '/ledger',
    zValidator('json', listEquipmentRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const {
        page = 1,
        itemsPerPage = 10,
        sortRow,
        sortOrder,
        search,
        filterCriteria = {},
      } = c.req.valid('json');

      const sortByKey = ALLOWED_SORT_KEYS.includes(sortRow as SortRow)
        ? (sortRow as SortRow)
        : 'equipmentId';
      const sortOrderValue: SortOrder =
        sortOrder === 'asc' || sortOrder === 'desc' ? sortOrder : 'asc';

      try {
        const result = await listEquipment({
          facilityCode,
          page,
          itemsPerPage,
          sortRow: sortByKey,
          sortOrder: sortOrderValue,
          search,
          filterCriteria: filterCriteria as FilterCriteria,
        });
        return c.json(result);
      } catch (error) {
        console.error('[equipment/list]Error executing query:', error);
        throw new HTTPException(500, {
          message: 'データの取得に失敗しました。',
        });
      }
    },
  )
  .post(
    '/details',
    zValidator('json', getEquipmentRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { equipmentId } = c.req.valid('json');

      let result: Awaited<ReturnType<typeof getEquipment>>;

      try {
        result = await getEquipment({ facilityCode, equipmentId });
      } catch (error) {
        console.error(
          '[equipment/get]Error fetching Equipment Details:',
          error,
        );
        throw new HTTPException(500, {
          message: '機器詳細の取得中にサーバーエラーが発生しました。',
        });
      }

      if (!result) {
        throw new HTTPException(404, {
          message: '該当するデータが見つかりませんでした。',
        });
      }

      return c.json(result);
    },
  )
  .post('/add', zValidator('json', addEquipmentRequestSchema), async (c) => {
    const facilityCode = c.get('facilityCode');
    const equipment = c.req.valid('json');

    try {
      await addEquipment({ ...equipment, facilityCode });
    } catch (error: unknown) {
      if (
        error instanceof DrizzleQueryError &&
        error.cause instanceof DatabaseError &&
        error.cause.code === '23505'
      ) {
        throw new HTTPException(409, {
          message: '同じ院内管理IDがすでに登録されています。',
        });
      }
      console.error(
        '[equipment/add]Error occurred while adding equipment:',
        error,
      );
      throw new HTTPException(500, {
        message: 'サーバーエラーが発生しました。',
      });
    }

    return c.body(null, 204);
  })
  .put(
    '/update',
    zValidator('json', updateEquipmentRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { updatedItem } = c.req.valid('json');

      let result: Awaited<ReturnType<typeof updateEquipment>>;

      try {
        result = await updateEquipment({ ...updatedItem, facilityCode });
      } catch (error) {
        console.error(
          '[equipment/update]Error occurred while updating equipment:',
          error,
        );
        throw new HTTPException(500, {
          message: 'サーバーエラーが発生しました。',
        });
      }

      if (!result) {
        throw new HTTPException(404, {
          message: 'Record not found or no changes made',
        });
      }

      return c.body(null, 204);
    },
  )
  .post(
    '/import',
    zValidator('json', importEquipmentRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { ledgerData } = c.req.valid('json');

      try {
        await importEquipment({ facilityCode, ledgerData });
      } catch (error) {
        console.error('[equipment/import]Transaction failed:', error);
        throw new HTTPException(500, {
          message: 'データのインポートに失敗しました。',
        });
      }

      return c.body(null, 204);
    },
  )
  .get('/types', async (c) => {
    const facilityCode = c.get('facilityCode');

    try {
      const result = await listEquipmentTypes({
        facilityCode,
      });
      return c.json(result);
    } catch (error) {
      console.error(
        '[equipment/list-types]Error fetching Equipment Types:',
        error,
      );
      throw new HTTPException(500, {
        message: 'サーバーエラーが発生しました',
      });
    }
  })
  .get('/manufacturer', async (c) => {
    const facilityCode = c.get('facilityCode');

    try {
      const result = await listEquipmentManufacturers({ facilityCode });
      return c.json(result);
    } catch (error) {
      console.error(
        '[equipment/list-manufacturers]Error fetching Equipment Manufacturer:',
        error,
      );
      throw new HTTPException(500, {
        message: 'サーバーエラーが発生しました',
      });
    }
  })
  .post(
    '/models',
    zValidator('json', listEquipmentModelsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { equipmentType } = c.req.valid('json');

      let result: Awaited<ReturnType<typeof listEquipmentModels>>;

      try {
        result = await listEquipmentModels({
          facilityCode,
          equipmentType,
        });
      } catch (error) {
        console.error(
          '[equipment/list-models]Error fetching Equipment Models:',
          error,
        );
        throw new HTTPException(500, {
          message: '機器型番の取得中にサーバーエラーが発生しました。',
        });
      }
      if (result.length === 0) {
        throw new HTTPException(404, {
          message: '機器型番が見つかりません。登録を確認してください。',
        });
      }
      return c.json(result);
    },
  )
  .get('/id', async (c) => {
    const facilityCode = c.get('facilityCode');

    let result: Awaited<ReturnType<typeof listEquipmentIds>>;

    try {
      result = await listEquipmentIds({ facilityCode });
    } catch (error) {
      console.error('[equipment/list-ids]Error fetching Equipment Id:', error);
      throw new HTTPException(500, {
        message: 'サーバーエラーが発生しました',
      });
    }

    if (result.length === 0) {
      throw new HTTPException(404, {
        message: '機器が見つかりません',
      });
    }

    return c.json(result.map((row) => row.equipmentId));
  })
  .get('/download-sample-xlsx-ledger', async (c) => {
    const fileName = 'sample.xlsx';

    if (!sampleLedgerFileExists()) {
      throw new HTTPException(404, {
        message:
          '機器台帳サンプルXLSXファイルが見つかりませんでした。運営に問い合わせてください。',
      });
    }

    c.header(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    c.header(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(fileName)}"`,
    );

    return stream(c, async (stream) => {
      const readStream = createSampleLedgerReadStream();

      for await (const chunk of readStream) {
        await stream.write(chunk);
      }
    });
  });

export default app;
