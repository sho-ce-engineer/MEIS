import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { FullConfig } from '@playwright/test';
import { startDatabase } from '../../support/startDatabase';

const SERVER_ENTRY = '.output/server/index.mjs';

/** 空のDBと、ビルド済みのアプリを起動する。DBの接続先は環境変数でテストにも渡る */
export default async (config: FullConfig) => {
  if (!existsSync(SERVER_ENTRY)) {
    throw new Error('先に npm run build:e2e を実行してください');
  }
  const { baseURL } = config.projects[0]?.use ?? {};
  if (!baseURL) throw new Error('baseURLが設定されていません');

  const database = await startDatabase();
  Object.assign(process.env, database.env);

  const app = spawn(
    process.execPath,
    ['--import', './tests/e2e/support/stubExternalServices.mjs', SERVER_ENTRY],
    {
      stdio: ['ignore', 'ignore', 'inherit'],
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: new URL(baseURL).port,
        FRONTEND_URL: baseURL,
        AUTH_ORIGIN: `${baseURL}/api/v2/auth`,
        SECRET_KEY: 'e2e-secret-key',
        RECAPTCHA_SECRET_KEY: 'e2e-recaptcha-secret',
        RESEND_API_KEY: 're_e2e',
        EMAIL_SERVICE_USER: 'service@example.com',
        EMAIL_SERVICE_OWNER: 'owner@example.com',
        // 1つのIPから続けて操作するため、回数の制限に届かないようにする
        NUXT_SECURITY_RATE_LIMITER_TOKENS_PER_INTERVAL: '100000',
      },
    },
  );
  const stop = async () => {
    if (app.exitCode === null) {
      app.kill();
      await once(app, 'exit');
    }
    await database.stop();
  };

  for (let i = 0; i < 60; i++) {
    if (app.exitCode !== null) break;
    const response = await fetch(baseURL).catch(() => null);
    if (response?.ok) return stop;
    await setTimeout(500);
  }
  await stop();
  throw new Error('アプリが起動しませんでした');
};
