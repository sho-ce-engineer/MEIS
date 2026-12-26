import type { ApiError } from '~/types/api-error';

/**
 * 業務のエラー。usecaseとrepositoryはこれを投げ、HTTPのステータスは知らない。
 * ステータスへの変換は error-handler.ts が行う。
 */
export class AppError extends Error {
  override readonly name = 'AppError';

  constructor(
    readonly apiError: ApiError,
    options?: ErrorOptions,
  ) {
    super(apiError.code, options);
  }
}
