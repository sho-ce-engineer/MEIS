import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from './error-handler';
import { zValidator } from './z-validator';

const createClient = (schema: z.ZodType) => {
  const app = new Hono()
    .post('/', zValidator('json', schema), (c) => c.json(c.req.valid('json')))
    .onError(errorHandler);

  return (body: string) =>
    app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
};

const getFields = async (schema: z.ZodType, body: unknown) => {
  const res = await createClient(schema)(JSON.stringify(body));
  expect(res.status).toBe(400);
  const json = await res.json();
  expect(json.code).toBe('INVALID_INPUT');
  return json.details.fields;
};

describe('zValidator', () => {
  it('検証に成功した場合、検証済みの値をハンドラーへ渡す', async () => {
    const post = createClient(z.object({ name: z.string().min(1) }));

    const res = await post(JSON.stringify({ name: '山田', extra: 1 }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ name: '山田' });
  });

  it('配列の誤りは、0から数えた位置を付けて全部返す', async () => {
    const schema = z.object({
      equipment: z.array(
        z.object({
          equipmentId: z.string().min(1).max(50),
          equipmentName: z.string().min(1),
        }),
      ),
    });
    const post = createClient(schema);

    const res = await post(
      JSON.stringify({
        equipment: [
          { equipmentId: 'ME-001', equipmentName: '輸液ポンプ' },
          { equipmentId: 'ME-002', equipmentName: '' },
          { equipmentId: 'M'.repeat(51), equipmentName: '輸液ポンプ' },
        ],
      }),
    );

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: {
        fields: [
          { index: 1, field: 'equipmentName', reason: 'required' },
          { index: 2, field: 'equipmentId', reason: 'too_big' },
        ],
      },
    });
  });

  it.each([
    ['未送信', {}],
    ['null', { name: null }],
    ['空文字', { name: '' }],
  ])('必須の項目が%sの場合、requiredを1つだけ返す', async (_, body) => {
    const schema = z.object({
      name: z
        .string()
        .min(1)
        .regex(/^[a-z]+$/),
    });

    expect(await getFields(schema, body)).toEqual([
      { field: 'name', reason: 'required' },
    ]);
  });

  it.each([
    ['型が違う', z.string(), 1, 'invalid_type'],
    [
      '許した型のどれでもない',
      z.union([z.string(), z.number()]),
      true,
      'invalid_type',
    ],
    ['形式が違う', z.email(), 'abc', 'invalid_format'],
    ['決まった値の一覧に無い', z.enum(['a', 'b']), 'c', 'invalid_value'],
    ['小さすぎる', z.number().min(1), 0, 'too_small'],
    ['大きすぎる', z.number().max(1), 2, 'too_big'],
  ])('%s場合の理由を返す', async (_, value, input, reason) => {
    expect(await getFields(z.object({ value }), { value: input })).toEqual([
      { field: 'value', reason },
    ]);
  });

  it('受け付けない項目を送った場合、その項目ごとにnot_allowedを返す', async () => {
    const schema = z.strictObject({ name: z.string() });

    expect(await getFields(schema, { name: 'a', min: 1, max: 2 })).toEqual([
      { field: 'min', reason: 'not_allowed' },
      { field: 'max', reason: 'not_allowed' },
    ]);
  });

  it('独自の検証では、paramsで渡した理由を返す', async () => {
    const schema = z
      .object({ min: z.number(), max: z.number() })
      .superRefine(({ min, max }, ctx) => {
        if (min <= max) return;
        for (const field of ['min', 'max']) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            params: { reason: 'range_reversed' },
          });
        }
      });

    expect(await getFields(schema, { min: 2, max: 1 })).toEqual([
      { field: 'min', reason: 'range_reversed' },
      { field: 'max', reason: 'range_reversed' },
    ]);
  });

  it('項目を特定できない誤りの場合、fieldsは空の配列になる', async () => {
    const schema = z
      .object({ name: z.string().optional() })
      .refine((value) => Object.keys(value).length > 0);

    expect(await getFields(schema, {})).toEqual([]);
    expect(await getFields(schema, 'text')).toEqual([]);
  });

  it('本文をJSONとして読めない場合、fieldsが空のINVALID_INPUTになる', async () => {
    const post = createClient(z.object({ name: z.string() }));

    const res = await post('{');

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      code: 'INVALID_INPUT',
      details: { fields: [] },
    });
  });

  it('検証を通ったあとのHTTPExceptionは、INVALID_INPUTに変えない', async () => {
    const app = new Hono()
      .post('/', zValidator('json', z.object({})), () => {
        throw new HTTPException(404, { message: '見つかりません。' });
      })
      .onError(errorHandler);

    const res = await app.request('/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ message: '見つかりません。' });
  });
});
