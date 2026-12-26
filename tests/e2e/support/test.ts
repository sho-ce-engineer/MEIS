import { randomUUID } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import bcrypt from 'bcryptjs';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from '~/server/db/schema';
import { addFacility, addUser } from '../../support/seed';

const PASSWORD = 'e2e-password';

const openDatabase = () => {
  const pool = new pg.Pool({
    host: process.env.PGHOST,
    port: Number(process.env.PGPORT),
    database: process.env.PGDATABASE,
    user: process.env.PGUSER,
    password: process.env.PGPASSWORD,
    max: 1,
  });
  return { db: drizzle(pool, { schema }), close: () => pool.end() };
};

interface Fixtures {
  db: ReturnType<typeof openDatabase>['db'];
  /** このテストだけの施設と、その管理者。ほかのテストのデータとは混ざらない */
  account: { facilityCode: string; userName: string; email: string };
  /** 管理者としてログインした画面 */
  loggedInPage: Page;
}

/** ログインの画面が変わったら、ここだけを直す */
export const login = async (page: Page, email: string, password = PASSWORD) => {
  await page.goto('/?action=login');
  await page.getByLabel('メールアドレス').fill(email);
  await page.getByLabel('パスワード').fill(password);
  await page.getByRole('button', { name: 'ログイン', exact: true }).click();
};

/** 画面を開き、操作できる状態になるまで待つ */
export const open = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: 'networkidle' });
};

export const test = base.extend<Fixtures>({
  page: async ({ page, baseURL }, use) => {
    // 外部のサイトには接続しない。reCAPTCHAは、確認済みの状態にする
    await page.route(
      (url) => url.origin !== baseURL,
      (route) => route.abort(),
    );
    await page.route('https://www.google.com/recaptcha/**', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `
          window.grecaptcha = {
            render: () => 0,
            reset: () => {},
            getResponse: () => 'e2e-token',
          };
          window.onRecaptchaLoad?.();
        `,
      }),
    );
    await use(page);
  },
  // biome-ignore lint/correctness/noEmptyPattern: Playwrightは分割代入の形を求める
  db: async ({}, use) => {
    const { db, close } = openDatabase();
    await use(db);
    await close();
  },
  account: async ({ db }, use) => {
    const facilityCode = `E2E-${randomUUID().slice(0, 8)}`;
    const userId = randomUUID();
    const account = {
      facilityCode,
      userName: '点検 太郎',
      email: `${userId}@example.com`,
    };
    await addFacility(db, facilityCode);
    await addUser(db, {
      userId,
      facilityCode,
      userName: account.userName,
      userEmail: account.email,
      userRole: 'admin',
      password: await bcrypt.hash(PASSWORD, 4),
    });
    await use(account);
  },
  loggedInPage: async ({ page, account }, use) => {
    await login(page, account.email);
    await page.waitForURL('**/Dashboard');
    await use(page);
  },
});

export { expect };
