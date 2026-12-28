import { Hono } from 'hono';
import type { Variables } from '~/server/v2/auth/middleware';
import { AppError } from '~/server/v2/lib/app-error';
import { zValidator } from '~/server/v2/lib/z-validator';
import { addInspectionItemRequestSchema } from './add/request-schema';
import { addInspectionItem } from './add/usecase';
import { copyInspectionItemsRequestSchema } from './copy/request-schema';
import { copyInspectionItems } from './copy/usecase';
import { deleteInspectionItem } from './delete/usecase';
import { getInspectionItem } from './get/usecase';
import { listInspectionItemsRequestSchema } from './list/request-schema';
import { listInspectionItems } from './list/usecase';
import { listInspectionItemDetailsRequestSchema } from './list-details/request-schema';
import { listInspectionItemDetails } from './list-details/usecase';
import { listInspectionTypesRequestSchema } from './list-types/request-schema';
import { listInspectionTypes } from './list-types/usecase';
import { reorderInspectionItemsRequestSchema } from './reorder/request-schema';
import { reorderInspectionItems } from './reorder/usecase';
import { updateInspectionItemRequestSchema } from './update/request-schema';
import { updateInspectionItem } from './update/usecase';

const app = new Hono<{ Variables: Variables }>()
  .get('/', zValidator('query', listInspectionItemsRequestSchema), async (c) =>
    c.json(
      await listInspectionItems({
        ...c.req.valid('query'),
        facilityCode: c.get('facilityCode'),
      }),
    ),
  )
  .post('/', zValidator('json', addInspectionItemRequestSchema), async (c) => {
    const row = await addInspectionItem({
      ...c.req.valid('json'),
      facilityCode: c.get('facilityCode'),
    });
    return c.json(row, 201);
  })
  .get(
    '/types',
    zValidator('query', listInspectionTypesRequestSchema),
    async (c) =>
      c.json(
        await listInspectionTypes({
          ...c.req.valid('query'),
          facilityCode: c.get('facilityCode'),
        }),
      ),
  )
  .post(
    '/copies',
    zValidator('json', copyInspectionItemsRequestSchema),
    async (c) => {
      const result = await copyInspectionItems({
        ...c.req.valid('json'),
        facilityCode: c.get('facilityCode'),
      });
      return c.json(result, 201);
    },
  )
  .put(
    '/order',
    zValidator('json', reorderInspectionItemsRequestSchema),
    async (c) =>
      c.json(
        await reorderInspectionItems({
          ...c.req.valid('json'),
          facilityCode: c.get('facilityCode'),
        }),
      ),
  )
  // 点検結果のAPIが1回分の詳細を返すようになったら消す
  .post(
    '/details',
    zValidator('json', listInspectionItemDetailsRequestSchema),
    async (c) => {
      const rows = await listInspectionItemDetails({
        ...c.req.valid('json'),
        facilityCode: c.get('facilityCode'),
      });
      if (rows.length === 0) throw new AppError({ code: 'NOT_FOUND' });
      return c.json(rows);
    },
  )
  .get('/:inspectionItemId', async (c) =>
    c.json(
      await getInspectionItem({
        facilityCode: c.get('facilityCode'),
        inspectionItemId: c.req.param('inspectionItemId'),
      }),
    ),
  )
  .patch(
    '/:inspectionItemId',
    zValidator('json', updateInspectionItemRequestSchema),
    async (c) =>
      c.json(
        await updateInspectionItem({
          facilityCode: c.get('facilityCode'),
          inspectionItemId: c.req.param('inspectionItemId'),
          fields: c.req.valid('json'),
        }),
      ),
  )
  .delete('/:inspectionItemId', async (c) => {
    const retired = await deleteInspectionItem({
      facilityCode: c.get('facilityCode'),
      inspectionItemId: c.req.param('inspectionItemId'),
    });
    return retired ? c.json(retired) : c.body(null, 204);
  });

export default app;
