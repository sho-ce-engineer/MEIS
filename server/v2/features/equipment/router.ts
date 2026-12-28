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
import { getEquipment } from './get/usecase';
import { importEquipmentRequestSchema } from './import/request-schema';
import { importEquipment } from './import/usecase';
import { listCandidatesRequestSchema } from './lib/list-candidates-request-schema';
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
  .get('/id/:equipmentId', async (c) => {
    const result = await getEquipment({
      facilityCode: c.get('facilityCode'),
      equipmentId: c.req.param('equipmentId'),
    });
    return c.json(result);
  })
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
  .get('/ids', zValidator('query', listCandidatesRequestSchema), async (c) => {
    const result = await listEquipmentIds({
      ...c.req.valid('query'),
      facilityCode: c.get('facilityCode'),
    });
    return c.json(result);
  })
  .get(
    '/types',
    zValidator('query', listCandidatesRequestSchema),
    async (c) => {
      const result = await listEquipmentTypes({
        ...c.req.valid('query'),
        facilityCode: c.get('facilityCode'),
      });
      return c.json(result);
    },
  )
  .get(
    '/manufacturers',
    zValidator('query', listCandidatesRequestSchema),
    async (c) => {
      const result = await listEquipmentManufacturers({
        ...c.req.valid('query'),
        facilityCode: c.get('facilityCode'),
      });
      return c.json(result);
    },
  )
  .get(
    '/models',
    zValidator('query', listEquipmentModelsRequestSchema),
    async (c) => {
      const result = await listEquipmentModels({
        ...c.req.valid('query'),
        facilityCode: c.get('facilityCode'),
      });
      return c.json(result);
    },
  )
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
