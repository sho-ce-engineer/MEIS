import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { addInspectionResultsRequestSchema } from './add/request-schema';
import { addInspectionResults } from './add/usecase';
import { countInspectionResultsRequestSchema } from './count/request-schema';
import { countInspectionResults } from './count/usecase';
import { deleteInspectionResultsRequestSchema } from './delete/request-schema';
import {
  type DeleteInspectionResultsOutcome,
  deleteInspectionResults,
} from './delete/usecase';
import { listInspectionResultsRequestSchema } from './list/request-schema';
import { listInspectionResults } from './list/usecase';

const app = new Hono<{ Variables: Variables }>();

app
  .post(
    '/history',
    zValidator('json', listInspectionResultsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const {
        page,
        itemsPerPage,
        sortRow,
        sortOrder,
        inspectionType,
        filterCriteria,
      } = c.req.valid('json');

      try {
        const result = await listInspectionResults({
          facilityCode,
          page,
          itemsPerPage,
          sortRow,
          sortOrder,
          inspectionType,
          filterCriteria,
        });
        return c.json(result);
      } catch (error) {
        console.error(
          '[inspection/results/list]Error occurred while fetching Inspection History.',
          error,
        );
        throw new HTTPException(500, {
          message: '点検履歴の取得中にエラーが発生しました。',
        });
      }
    },
  )
  .post(
    '/count',
    zValidator('json', countInspectionResultsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const { jpyDate } = c.req.valid('json');

      try {
        const count = await countInspectionResults({ facilityCode, jpyDate });
        return c.json({ count });
      } catch (error) {
        console.error(
          '[inspection/results/count]Error occurred while fetching Inspection Result.',
          error,
        );
        throw new HTTPException(500, {
          message: '点検結果のカウント処理中にエラーが発生しました。',
        });
      }
    },
  )
  .post(
    '/',
    zValidator('json', addInspectionResultsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const userId = c.get('userId');
      const { results } = c.req.valid('json');

      try {
        await addInspectionResults({
          facilityCode,
          userId,
          results,
        });
        return c.body(null, 204);
      } catch (error) {
        console.error('[inspection/results/add]Transaction failed:', error);
        throw new HTTPException(500, {
          message: '点検結果の保存中にエラーが発生しました。',
        });
      }
    },
  )
  .delete(
    '/',
    zValidator('json', deleteInspectionResultsRequestSchema),
    async (c) => {
      const facilityCode = c.get('facilityCode');
      const userId = c.get('userId');
      const isAdmin = c.get('userRole') === 'admin';
      const { resultIds } = c.req.valid('json');

      let outcome: DeleteInspectionResultsOutcome;

      try {
        outcome = await deleteInspectionResults({
          facilityCode,
          userId,
          isAdmin,
          resultIds,
        });
      } catch (error) {
        console.error(
          '[inspection/results/delete]Error occurred while deleting Inspection Result Data.',
          error,
        );
        throw new HTTPException(500, {
          message: '点検結果の削除処理中にエラーが発生しました。',
        });
      }

      if (outcome === 'forbidden') {
        throw new HTTPException(403, {
          message: '点検結果を削除できるのは、点検した本人か管理者だけです。',
        });
      }
      if (outcome === 'expired') {
        throw new HTTPException(400, {
          message: '点検結果を削除できるのは、保存した当日だけです。',
        });
      }

      return c.body(null, 204);
    },
  );

export default app;
