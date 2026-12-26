// アプリのサーバーで最初に読み込み、外部のサービスへの通信を置き換える
const originalFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith('https://www.google.com/recaptcha/')) {
    return Response.json({ success: true });
  }
  if (url.startsWith('https://api.resend.com/')) {
    return Response.json({ id: 'test-mail' });
  }
  return originalFetch(input, init);
};
