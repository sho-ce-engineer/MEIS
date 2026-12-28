import { type Context, Hono } from 'hono';
import type { Variables } from '~/server/v2/auth/middleware';
import { zValidator } from '~/server/v2/lib/z-validator';
import { addIssueRequestSchema } from './add/request-schema';
import { addIssue } from './add/usecase';
import { countTodayIssues } from './count-today/usecase';
import { deleteIssue } from './delete/usecase';
import { getIssue } from './get/usecase';
import { listIssuesRequestSchema } from './list/request-schema';
import { listIssues } from './list/usecase';

const getActor = (c: Context<{ Variables: Variables }>) => ({
  facilityCode: c.get('facilityCode'),
  userId: c.get('userId'),
  isAdmin: c.get('userRole') === 'admin',
});

const app = new Hono<{ Variables: Variables }>();

app
  .get('/', zValidator('query', listIssuesRequestSchema), async (c) =>
    c.json(
      await listIssues({
        ...c.req.valid('query'),
        facilityCode: c.get('facilityCode'),
      }),
    ),
  )
  // :issueId より先に書く
  .get('/count', async (c) =>
    c.json({ count: await countTodayIssues(c.get('facilityCode')) }),
  )
  .get('/:issueId', async (c) =>
    c.json(await getIssue({ ...getActor(c), issueId: c.req.param('issueId') })),
  )
  .post('/', zValidator('json', addIssueRequestSchema), async (c) =>
    c.json(await addIssue({ ...c.req.valid('json'), ...getActor(c) }), 201),
  )
  .delete('/:issueId', async (c) => {
    await deleteIssue({ ...getActor(c), issueId: c.req.param('issueId') });
    return c.body(null, 204);
  });

export default app;
