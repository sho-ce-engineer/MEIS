import { FetchError } from 'ofetch';
import { describe, expect, it } from 'vitest';
import { getApiErrorMessage } from './getApiErrorMessage';

const buildFetchError = (data: unknown) => {
  const error = new FetchError('Request failed');
  error.data = data;
  return error;
};

describe('getApiErrorMessage', () => {
  it('レスポンスが{ message }の場合、そのメッセージを返す', () => {
    const error = buildFetchError({ message: '管理者権限がありません。' });

    expect(getApiErrorMessage(error, '既定の文言')).toBe(
      '管理者権限がありません。',
    );
  });

  it('レスポンスが{ code }の場合、codeに対応する文面を返す', () => {
    const error = buildFetchError({
      code: 'INVALID_INPUT',
      details: { fields: [] },
    });

    expect(getApiErrorMessage(error, '既定の文言')).toBe(
      '入力内容に誤りがあります。',
    );
  });

  it('文面を決めていないcodeの場合、既定の文言を返す', () => {
    expect(
      getApiErrorMessage(buildFetchError({ code: 'NOT_FOUND' }), '既定の文言'),
    ).toBe('既定の文言');
  });

  it('レスポンスにmessageもcodeも無い場合、既定の文言を返す', () => {
    expect(getApiErrorMessage(buildFetchError('Not Found'), '既定の文言')).toBe(
      '既定の文言',
    );
  });

  it('レスポンスを受け取れなかった場合、既定の文言を返す', () => {
    expect(getApiErrorMessage(buildFetchError(undefined), '既定の文言')).toBe(
      '既定の文言',
    );
    expect(getApiErrorMessage(new Error('network'), '既定の文言')).toBe(
      '既定の文言',
    );
  });
});
