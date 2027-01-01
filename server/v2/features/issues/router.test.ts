import { Hono } from 'hono';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Variables } from '~/server/v2/auth/middleware';
import { errorHandler } from '~/server/v2/lib/error-handler';
import { addIssue } from './add/usecase';
import { countTodayIssues } from './count-today/usecase';
import { deleteIssue } from './delete/usecase';
import { getIssue } from './get/usecase';
import { listIssues } from './list/usecase';
import issuesRouter from './router';

vi.mock('./add/usecase');
vi.mock('./count-today/usecase');
vi.mock('./delete/usecase');
vi.mock('./get/usecase');
vi.mock('./list/usecase');

const request = (path: string, init?: RequestInit, userRole = 'general') =>
  new Hono<{ Variables: Variables }>()
    .use('*', async (c, next) => {
      c.set('facilityCode', 'FAC001');
      c.set('userId', 'user-1');
      c.set('userRole', userRole);
      await next();
    })
    .route('/issues', issuesRouter)
    .onError(errorHandler)
    .request(`/issues${path}`, init);

const post = (body: object) =>
  request('', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const actor = { facilityCode: 'FAC001', userId: 'user-1', isAdmin: false };
const issue = { issueId: 'issue-1' } as Awaited<ReturnType<typeof getIssue>>;

beforeEach(() => {
  vi.resetAllMocks();
});

describe('issues router: GET /', () => {
  beforeEach(() => {
    vi.mocked(listIssues).mockResolvedValue({ items: [], total: 0 });
  });

  it('条件を省くと、対応日時の新しい順の1ページ目を返す', async () => {
    const res = await request('');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [], total: 0 });
    expect(listIssues).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      page: 1,
      itemsPerPage: 10,
      sortBy: 'respondedAt',
      sortOrder: 'desc',
    });
  });

  it('クエリ文字列の条件を渡す（itemsPerPageは一覧の「All」の値まで）', async () => {
    const res = await request(
      '?page=2&itemsPerPage=999999&sortBy=location&sortOrder=asc&respondedDate=2026-10-16&equipmentId=EQ&equipmentSerialNumber=S1&location=ICU',
    );

    expect(res.status).toBe(200);
    expect(listIssues).toHaveBeenCalledWith({
      facilityCode: 'FAC001',
      page: 2,
      itemsPerPage: 999999,
      sortBy: 'location',
      sortOrder: 'asc',
      respondedDate: '2026-10-16',
      equipmentId: 'EQ',
      equipmentSerialNumber: 'S1',
      location: 'ICU',
    });
  });

  it('決めていない並べ替えの値は400', async () => {
    const res = await request('?sortBy=description');

    expect(res.status).toBe(400);
    expect(listIssues).not.toHaveBeenCalled();
  });

  it('予期しないエラーは500', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(listIssues).mockRejectedValue(new Error('DB接続エラー'));

    const res = await request('');

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
  });
});

it('GET /count は、1件の取得ではなく件数を返す', async () => {
  vi.mocked(countTodayIssues).mockResolvedValue(3);

  const res = await request('/count');

  expect(await res.json()).toEqual({ count: 3 });
  expect(countTodayIssues).toHaveBeenCalledWith('FAC001');
  expect(getIssue).not.toHaveBeenCalled();
});

it.each([
  ['general', false],
  ['admin', true],
])('GET /:issueId は、権限（%s）を渡して1件を返す', async (role, isAdmin) => {
  vi.mocked(getIssue).mockResolvedValue(issue);

  const res = await request('/issue-1', undefined, role);

  expect(res.status).toBe(200);
  expect(await res.json()).toEqual(issue);
  expect(getIssue).toHaveBeenCalledWith({
    ...actor,
    isAdmin,
    issueId: 'issue-1',
  });
});

describe('issues router: POST /', () => {
  const body = {
    equipmentId: 'EQ001',
    respondedAt: '2026-10-16T14:30:00+09:00',
    location: 'ICU',
    description: '電源が入らない',
  };

  it('報告者をログイン中の本人にして保存し、201で返す', async () => {
    vi.mocked(addIssue).mockResolvedValue(issue);

    const res = await post(body);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(issue);
    expect(addIssue).toHaveBeenCalledWith({
      ...actor,
      ...body,
      equipmentSerialNumber: null,
    });
  });

  it('必須の項目が空なら、すべての項目を400で返す', async () => {
    const res = await post({ ...body, location: '', description: '' });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: {
        fields: [
          { field: 'location', reason: 'required' },
          { field: 'description', reason: 'required' },
        ],
      },
    });
    expect(addIssue).not.toHaveBeenCalled();
  });
});

it('DELETE /:issueId は204を返す', async () => {
  const res = await request('/issue-1', { method: 'DELETE' });

  expect(res.status).toBe(204);
  expect(deleteIssue).toHaveBeenCalledWith({ ...actor, issueId: 'issue-1' });
});
