import type { FetchError } from 'ofetch';
import type { ApiError, ApiErrorCode, LegacyApiError } from '~/types/api-error';

/** ここに無いcodeは、呼び出し側の文面を使う */
const MESSAGE_BY_CODE: Partial<Record<ApiErrorCode, string>> = {
  INVALID_INPUT: '入力内容に誤りがあります。',
  DELETE_PERIOD_EXPIRED: '削除できるのは、保存した当日だけです。',
  FORBIDDEN: 'この操作を行う権限がありません。',
  INTERNAL: 'サーバーエラーが発生しました。',
};

export const getApiErrorMessage = (error: unknown, fallback: string) => {
  const data = (
    error as FetchError<Partial<ApiError & LegacyApiError>> | undefined
  )?.data;

  return (
    data?.message ?? (data?.code && MESSAGE_BY_CODE[data.code]) ?? fallback
  );
};
