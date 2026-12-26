import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { addInspectionItemRequestSchema } from './add/request-schema';
import { addInspectionItem } from './add/usecase';
import { copyInspectionItemsRequestSchema } from './copy/request-schema';
import { copyInspectionItems } from './copy/usecase';
import { deleteInspectionItemRequestSchema } from './delete/request-schema';
import { deleteInspectionItem } from './delete/usecase';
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

const app = new Hono<{ Variables: Variables }>();

app
  .post(
    '/list',
    zValidator('json', listInspectionItemsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { equipmentModel, inspectionType } = c.req.valid('json');

      let rows: Awaited<ReturnType<typeof listInspectionItems>>;
      try {
        rows = await listInspectionItems({
          facilityCode,
          equipmentModel,
          inspectionType,
        });
      } catch (error) {
        console.error('[inspection/items/list]Database query error for', error);
        throw new HTTPException(500, {
          message: '点検項目の取得中にエラーが発生しました。',
        });
      }

      if (rows.length === 0) {
        throw new HTTPException(404, {
          message: '点検項目が見つかりません。',
        });
      }

      return c.json(rows);
    },
  )
  .post(
    '/details',
    zValidator('json', listInspectionItemDetailsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { inspectionItemIds } = c.req.valid('json');

      let rows: Awaited<ReturnType<typeof listInspectionItemDetails>>;
      try {
        rows = await listInspectionItemDetails({
          facilityCode,
          inspectionItemIds,
        });
      } catch (error) {
        console.error(
          '[inspection/items/list-details]Error occurred while fetching inspection item details:',
          error,
        );
        throw new HTTPException(500, {
          message: '点検項目の詳細の取得中にエラーが発生しました。',
        });
      }

      if (rows.length === 0) {
        throw new HTTPException(404, {
          message: '該当するデータが見つかりませんでした。',
        });
      }

      return c.json(rows);
    },
  )
  .post('/', zValidator('json', addInspectionItemRequestSchema), async (c) => {
    const facilityCode = c.get('facilityCode');
    const {
      inspectionType,
      inspectionItemCategory,
      inspectionItem,
      inspectionItemDescription,
      inspectionComponentType,
      equipmentType,
      equipmentModel,
      min,
      max,
      suffix,
      lowerLimit,
      upperLimit,
    } = c.req.valid('json');

    try {
      const row = await addInspectionItem({
        facilityCode,
        inspectionType,
        inspectionItemCategory,
        inspectionItem,
        inspectionItemDescription,
        inspectionComponentType,
        equipmentType,
        equipmentModel,
        min,
        max,
        suffix,
        lowerLimit,
        upperLimit,
      });
      return c.json(row);
    } catch (error) {
      console.error(
        '[inspection/items/add]Error occurred while adding inspection item.',
        error,
      );
      throw new HTTPException(500, {
        message: '点検項目の保存中にエラーが発生しました。',
      });
    }
  })
  .put(
    '/',
    zValidator('json', updateInspectionItemRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const {
        inspectionItemId,
        inspectionType,
        inspectionItemCategory,
        inspectionItem,
        inspectionItemDescription,
        inspectionComponentType,
        inspectionSortNumber,
        min,
        max,
        suffix,
        lowerLimit,
        upperLimit,
      } = c.req.valid('json');

      let row: Awaited<ReturnType<typeof updateInspectionItem>>;
      try {
        row = await updateInspectionItem({
          facilityCode,
          inspectionItemId,
          inspectionType,
          inspectionItemCategory,
          inspectionItem,
          inspectionItemDescription,
          inspectionComponentType,
          inspectionSortNumber,
          min,
          max,
          suffix,
          lowerLimit,
          upperLimit,
        });
      } catch (error) {
        console.error(
          '[inspection/items/update]Error occurred while updating inspection item.',
          error,
        );
        throw new HTTPException(500, {
          message: '点検項目の保存中にエラーが発生しました。',
        });
      }

      if (!row) {
        throw new HTTPException(404, {
          message: '点検項目が登録されていません。',
        });
      }

      return c.json(row);
    },
  )
  .delete(
    '/',
    zValidator('json', deleteInspectionItemRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { inspectionItemId } = c.req.valid('json');

      try {
        await deleteInspectionItem({ facilityCode, inspectionItemId });
        return c.body(null, 204);
      } catch (error) {
        console.error(
          '[inspection/items/delete]Error occurred while deleting Inspection Result Data.',
          error,
        );
        throw new HTTPException(500, {
          message: '点検項目の削除処理中にエラーが発生しました。',
        });
      }
    },
  )
  .post(
    '/copy',
    zValidator('json', copyInspectionItemsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { baseInspectionData, targetInspectionData } = c.req.valid('json');

      try {
        await copyInspectionItems({
          facilityCode,
          baseEquipmentType: baseInspectionData.baseEquipmentType,
          baseEquipmentModel: baseInspectionData.baseEquipmentModel,
          baseInspectionType: baseInspectionData.baseInspectionType,
          targetEquipmentType: targetInspectionData.targetEquipmentType,
          targetEquipmentModel: targetInspectionData.targetEquipmentModel,
          targetInspectionType: targetInspectionData.targetInspectionType,
        });
        return c.body(null, 204);
      } catch (error) {
        console.error('[inspection/items/copy]Transaction failed:', error);
        throw new HTTPException(500, {
          message: '点検項目のコピー中にエラーが発生しました。',
        });
      }
    },
  )
  .put(
    '/sorted',
    zValidator('json', reorderInspectionItemsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { updatedItems } = c.req.valid('json');

      try {
        await reorderInspectionItems({ facilityCode, updatedItems });
        return c.body(null, 204);
      } catch (error) {
        console.error('[inspection/items/reorder]Transaction failed:', error);
        throw new HTTPException(500, {
          message: '点検項目の並び順の保存中にエラーが発生しました。',
        });
      }
    },
  )
  .post(
    '/types',
    zValidator('json', listInspectionTypesRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { equipmentModel } = c.req.valid('json');

      try {
        const result = await listInspectionTypes({
          facilityCode,
          equipmentModel,
        });
        return c.json(result);
      } catch (error) {
        console.error(
          '[inspection/items/list-types]Error fetching inspection types:',
          error,
        );
        throw new HTTPException(500, {
          message: 'サーバーエラーが発生しました',
        });
      }
    },
  );

export default app;
