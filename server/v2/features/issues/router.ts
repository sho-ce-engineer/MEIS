import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { Variables } from '~/server/v2/auth/middleware';
import { addIssueRequestSchema } from '~/server/v2/features/issues/add/request-schema';
import { addIssue } from '~/server/v2/features/issues/add/usecase';
import { countTodayIssues } from '~/server/v2/features/issues/count-today/usecase';
import { deleteIssueRequestSchema } from '~/server/v2/features/issues/delete/request-schema';
import { deleteIssue } from '~/server/v2/features/issues/delete/usecase';
import { listIssuesRequestSchema } from '~/server/v2/features/issues/list/request-schema';
import { listIssues } from '~/server/v2/features/issues/list/usecase';
import { zValidator } from '~/server/v2/lib/z-validator';

const app = new Hono<{ Variables: Variables }>();

app
  .post('/list', zValidator('json', listIssuesRequestSchema), async (c) => {
    const facilityCode = c.get('facilityCode');
    const { page, itemsPerPage, sortRow, sortOrder, filterCriteria } =
      c.req.valid('json');

    try {
      const result = await listIssues({
        page,
        itemsPerPage,
        sortRow,
        sortOrder,
        filterCriteria,
        facilityCode,
      });
      return c.json(result);
    } catch (error) {
      console.error('[issues/list]Error fetching list:', error);
      throw new HTTPException(500, {
        message: 'データの取得に失敗しました。',
      });
    }
  })
  .get('/count', async (c) => {
    const facilityCode = c.get('facilityCode');

    try {
      const count = await countTodayIssues(facilityCode);
      return c.json({ count });
    } catch (error) {
      console.error('[issues/count]Error fetching count:', error);
      throw new HTTPException(500, {
        message: '報告数の取得中にエラーが発生しました。',
      });
    }
  })
  .post('/', zValidator('json', addIssueRequestSchema), async (c) => {
    const facilityCode = c.get('facilityCode');
    const { reportedDate, reporter, location, description, equipmentId } =
      c.req.valid('json');

    try {
      await addIssue({
        facilityCode,
        reportedDate,
        reporter,
        location,
        description,
        equipmentId,
      });
      return c.body(null, 204);
    } catch (error) {
      console.error('[issues/add]Error inserting issue:', error);
      throw new HTTPException(500, {
        message: 'サーバーエラーが発生しました。',
      });
    }
  })
  .delete('/', zValidator('json', deleteIssueRequestSchema), async (c) => {
    const facilityCode = c.get('facilityCode');
    const { issueId } = c.req.valid('json');

    try {
      await deleteIssue({ facilityCode, issueId });
      return c.body(null, 204);
    } catch (error) {
      console.error('[issues/delete]Error deleting issue:', error);
      throw new HTTPException(500, {
        message: 'サーバーエラーが発生しました。',
      });
    }
  });

export default app;
