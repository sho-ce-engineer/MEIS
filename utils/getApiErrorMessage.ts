import type { FetchError } from 'ofetch';
import type { ApiError, ApiErrorCode, LegacyApiError } from '~/types/api-error';

/** ここに無いcodeは、呼び出し側の文面を使う */
const MESSAGE_BY_CODE: Partial<Record<ApiErrorCode, string>> = {
  INVALID_INPUT: '入力内容に誤りがあります。',
  CURRENT_PASSWORD_INCORRECT: '今のパスワードが正しくありません。',
  LAST_ADMIN:
    '施設には管理者が1人以上必要です。先に別のメンバーを管理者にしてください。',
  EMAIL_ALREADY_USED: 'そのメールアドレスはすでに登録されています。',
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
