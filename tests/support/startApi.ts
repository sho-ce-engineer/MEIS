import { drizzle } from 'drizzle-orm/pglite';
import { encode } from 'next-auth/jwt';
import { afterAll, beforeEach, vi } from 'vitest';
import * as schema from '~/server/db/schema';
import { startDatabase } from './startDatabase';

const SECRET_KEY = 'test-secret-key';

interface RequestOptions {
  /** ログインしているユーザーのID。省くと未ログイン */
  as?: string;
  body?: unknown;
}

export interface SentMail {
  to: string[];
  subject: string;
  text: string;
}

/**
 * 空のDBにつないだv2のAPIを用意する。DB・ルーティング・認証は本物を使い、
 * 外部のサービス（reCAPTCHA・メール送信）への通信だけを置き換える。
 */
export const startApi = async () => {
  const database = await startDatabase();
  Object.assign(process.env, database.env, {
    SECRET_KEY,
    RECAPTCHA_SECRET_KEY: 'test-recaptcha-secret',
    RESEND_API_KEY: 're_test',
    EMAIL_SERVICE_USER: 'service@example.com',
    EMAIL_SERVICE_OWNER: 'owner@example.com',
    FRONTEND_URL: 'http://localhost:3000',
  });

  const mails: SentMail[] = [];
  const recaptcha = { success: true };
  vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === 'https://www.google.com/recaptcha/api/siteverify') {
      return Response.json({ success: recaptcha.success });
    }
    if (url === 'https://api.resend.com/emails') {
      mails.push(JSON.parse(String(init?.body)));
      return Response.json({ id: 'test-mail' });
    }
    throw new Error(`テストで想定していない通信です: ${url}`);
  });

  // Nitroが用意する関数。HonoにRequestをそのまま渡す形に置き換える
  vi.stubGlobal('defineEventHandler', (handler: unknown) => handler);
  vi.stubGlobal('toWebRequest', (request: Request) => request);
  const { default: handler } = await import('~/server/api/v2/[...]');
  const fetchApi = handler as unknown as (
    request: Request,
  ) => Promise<Response>;

  const request = async (
    method: string,
    path: string,
    { as, body }: RequestOptions = {},
  ) => {
    const headers = new Headers();
    if (body !== undefined) headers.set('Content-Type', 'application/json');
    if (as) {
      const token = await encode({ token: { userId: as }, secret: SECRET_KEY });
      headers.set('Cookie', `auth.token=${token}`);
    }

    const response = await fetchApi(
      new Request(`http://localhost/api/v2${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : undefined,
    };
  };

  const db = drizzle(database.client, { schema });

  beforeEach(async () => {
    const { rows } = await database.client.query<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'",
    );
    const tables = rows.map(({ tablename }) => `"${tablename}"`).join(', ');
    await database.client.exec(`TRUNCATE ${tables} RESTART IDENTITY CASCADE`);
    mails.length = 0;
    recaptcha.success = true;
  });

  afterAll(async () => {
    const { default: pool } = await import('~/server/config/db');
    await pool.end();
    await database.stop();
  });

  return { db, mails, recaptcha, request };
};

export type Api = Awaited<ReturnType<typeof startApi>>;
