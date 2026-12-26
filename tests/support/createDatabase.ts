import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';

export const migrationsFolder = fileURLToPath(
  new URL('../../drizzle', import.meta.url),
);

/**
 * drizzle/0000 は既存のDBから取り込んだもので、全体がコメントアウトされている。
 * 適用済みとして記録しているDBがあるためファイルは変えず、読み込むときに外す。
 */
export const readBaselineStatements = async () => {
  const sql = await readFile(
    `${migrationsFolder}/0000_tricky_albert_cleary.sql`,
    'utf8',
  );
  const start = sql.indexOf('/*');
  const end = sql.lastIndexOf('*/');
  if (start === -1 || end === -1) {
    throw new Error('drizzle/0000 のコメントの範囲が見つかりません');
  }
  return sql.slice(start + 2, end).split('--> statement-breakpoint');
};

const readBaselineEntry = async () => {
  const journal: { entries: { idx: number; when: number }[] } = JSON.parse(
    await readFile(`${migrationsFolder}/meta/_journal.json`, 'utf8'),
  );
  const entry = journal.entries.find(({ idx }) => idx === 0);
  if (!entry) throw new Error('drizzle/0000 の記録が見つかりません');
  return entry;
};

/**
 * 空のDBを作り、すべてのマイグレーションを順に適用する。
 * 既存のDBと同じく、0000 は適用済みと記録し、0001 以降は migrate で適用する。
 */
export const createDatabase = async () => {
  const client = await PGlite.create();

  for (const statement of await readBaselineStatements()) {
    await client.exec(statement);
  }

  const { when } = await readBaselineEntry();
  await client.exec(`
    CREATE SCHEMA drizzle;
    CREATE TABLE drizzle.__drizzle_migrations (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    );
  `);
  await client.query(
    'INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)',
    ['baseline', when],
  );
  await migrate(drizzle(client), { migrationsFolder });

  return client;
};
