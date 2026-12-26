import { DrizzleQueryError } from 'drizzle-orm/errors';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import pg from 'pg';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from './app-error';
import { errorHandler } from './error-handler';

const request = (error: Error) =>
  new Hono()
    .get('/', () => {
      throw error;
    })
    .onError(errorHandler)
    .request('/');

const consoleError = vi.spyOn(console, 'error');

beforeEach(() => {
  consoleError.mockReset();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('errorHandler', () => {
  it('AppErrorの場合、codeに対応するステータスで返し、ログは出さない', async () => {
    const res = await request(new AppError({ code: 'LAST_ADMIN' }));

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ code: 'LAST_ADMIN' });
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('detailsを持つAppErrorの場合、detailsも返す', async () => {
    const details = {
      staleInspectionItemIds: ['item-1'],
      missingInspectionItemIds: [],
    };

    const res = await request(
      new AppError({ code: 'INSPECTION_ITEMS_CHANGED', details }),
    );

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      code: 'INSPECTION_ITEMS_CHANGED',
      details,
    });
  });

  it('HTTPExceptionの場合、そのステータスコードと{ message }のJSONを返す', async () => {
    const res = await request(
      new HTTPException(404, { message: 'ユーザーが見つかりません。' }),
    );

    expect(res.status).toBe(404);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(await res.json()).toEqual({ message: 'ユーザーが見つかりません。' });
  });

  it('予期しないエラーの場合、500とINTERNALを返し、内容はログだけに出す', async () => {
    const error = new Error('connection refused');

    const res = await request(error);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
    expect(consoleError).toHaveBeenCalledExactlyOnceWith('[v2]GET /', error);
  });

  it('DBのエラーの場合、問い合わせの値をログに出さない', async () => {
    const cause = new pg.DatabaseError('duplicate key', 0, 'error');
    cause.code = '23505';
    cause.constraint = 'users_user_email_key';
    cause.detail = 'Key (user_email)=(secret@example.com) already exists.';

    const res = await request(
      new DrizzleQueryError('insert into users', ['secret@example.com'], cause),
    );
    await request(cause);

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: 'INTERNAL' });
    expect(consoleError).toHaveBeenCalledTimes(2);
    for (const [, logged] of consoleError.mock.calls) {
      expect(logged).toEqual({
        name: 'error',
        code: '23505',
        constraint: 'users_user_email_key',
      });
    }
  });
});
