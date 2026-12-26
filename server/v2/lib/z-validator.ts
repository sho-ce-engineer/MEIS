import { zValidator as zv } from '@hono/zod-validator';
import type { ValidationTargets } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { z } from 'zod';
import type { FieldError, FieldErrorReason } from '~/types/api-error';
import { AppError } from './app-error';

const REASON_BY_ISSUE_CODE = {
  invalid_type: 'invalid_type',
  invalid_union: 'invalid_type',
  invalid_format: 'invalid_format',
  invalid_value: 'invalid_value',
  invalid_key: 'invalid_value',
  invalid_element: 'invalid_value',
  not_multiple_of: 'invalid_value',
  too_small: 'too_small',
  too_big: 'too_big',
  unrecognized_keys: 'not_allowed',
  custom: 'invalid_value',
} as const satisfies Record<z.core.$ZodIssue['code'], FieldErrorReason>;

const getValue = (input: unknown, path: PropertyKey[]) =>
  path.reduce<unknown>(
    (value, key) => (value as Record<PropertyKey, unknown> | undefined)?.[key],
    input,
  );

const isEmpty = (value: unknown) =>
  value === undefined || value === null || value === '';

const toReason = (issue: z.core.$ZodIssue, input: unknown) => {
  // 独自の検証は、ctx.addIssue({ code: 'custom', params: { reason } }) で理由を渡す
  const reason: FieldErrorReason | undefined =
    issue.code === 'custom' ? issue.params?.reason : undefined;
  if (reason) return reason;

  return isEmpty(getValue(input, issue.path))
    ? 'required'
    : REASON_BY_ISSUE_CODE[issue.code];
};

/** 項目を特定できない誤り（本文全体の形の誤りなど）は、空の配列になる */
const toFieldErrors = (issues: z.core.$ZodIssue[], input: unknown) => {
  const fields = new Map<string, FieldError>();

  for (const issue of issues) {
    const index = issue.path.find((key) => typeof key === 'number');
    const parent = issue.path.findLast((key) => typeof key === 'string');
    const names = issue.code === 'unrecognized_keys' ? issue.keys : [parent];

    for (const field of names) {
      if (field === undefined) continue;
      const error: FieldError = {
        ...(index === undefined ? {} : { index }),
        field,
        reason:
          issue.code === 'unrecognized_keys'
            ? 'not_allowed'
            : toReason(issue, input),
      };
      // 空の値は、文字数と形式の両方で誤りになることがある
      fields.set(JSON.stringify(error), error);
    }
  }

  return [...fields.values()];
};

export const zValidator = <
  T extends z.ZodType,
  Target extends keyof ValidationTargets,
>(
  target: Target,
  schema: T,
) => {
  const validate = zv(target, schema, (result) => {
    if (!result.success) {
      throw new AppError({
        code: 'INVALID_INPUT',
        details: { fields: toFieldErrors(result.error.issues, result.data) },
      });
    }
  });

  const validateBody: typeof validate = async (c, next) => {
    let isValidated = false;
    try {
      return await validate(c, () => {
        isValidated = true;
        return next();
      });
    } catch (error) {
      // 本文をJSONとして読めないとき、HonoはHTTPExceptionを投げる
      if (!isValidated && error instanceof HTTPException) {
        throw new AppError(
          { code: 'INVALID_INPUT', details: { fields: [] } },
          { cause: error },
        );
      }
      throw error;
    }
  };

  return validateBody;
};
