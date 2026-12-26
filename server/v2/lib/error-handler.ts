import { DrizzleQueryError } from 'drizzle-orm/errors';
import type { ErrorHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import pg from 'pg';
import type { ApiError, ApiErrorCode, LegacyApiError } from '~/types/api-error';
import { AppError } from './app-error';

const STATUS_BY_CODE = {
  INVALID_INPUT: 400,
  CURRENT_PASSWORD_INCORRECT: 400,
  LAST_ADMIN: 400,
  DELETE_PERIOD_EXPIRED: 400,
  INSPECTION_ITEM_UNAVAILABLE: 400,
  INSPECTION_ITEM_ORDER_MISMATCH: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  EQUIPMENT_ID_ALREADY_USED: 409,
  EMAIL_ALREADY_USED: 409,
  INSPECTION_ITEMS_CHANGED: 409,
  INTERNAL: 500,
} as const satisfies Record<ApiErrorCode, ContentfulStatusCode>;

/**
 * DBのエラーの文には、問い合わせの値（メールアドレスやパスワードのハッシュなど）が
 * 入るため、種類・code・制約の名前だけを取り出す
 */
const toLoggable = (error: unknown) => {
  if (
    !(error instanceof DrizzleQueryError || error instanceof pg.DatabaseError)
  ) {
    return error;
  }

  const { name, code, constraint } = (error.cause ??
    error) as Partial<pg.DatabaseError>;
  return { name, code, constraint };
};

export const errorHandler: ErrorHandler = (error, c) => {
  if (error instanceof HTTPException) {
    return c.json<LegacyApiError>({ message: error.message }, error.status);
  }

  const apiError: ApiError =
    error instanceof AppError ? error.apiError : { code: 'INTERNAL' };
  const status = STATUS_BY_CODE[apiError.code];

  if (status >= 500) {
    const source = error instanceof AppError ? (error.cause ?? error) : error;
    console.error(`[v2]${c.req.method} ${c.req.path}`, toLoggable(source));
  }

  return c.json<ApiError>(apiError, status);
};
