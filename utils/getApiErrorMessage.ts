import type { FetchError } from 'ofetch';
import type { ApiError, ApiErrorCode, LegacyApiError } from '~/types/api-error';

/** ここに無いcodeは、呼び出し側の文面を使う */
const MESSAGE_BY_CODE: Partial<Record<ApiErrorCode, string>> = {
  INVALID_INPUT: '入力内容に誤りがあります。',
  INSPECTION_ITEMS_CHANGED:
    '点検項目が更新されています。最新の内容を確認して、もう一度操作してください。',
  INSPECTION_ITEM_UNAVAILABLE:
    '点検項目が更新されています。もう一度操作してください。',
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
