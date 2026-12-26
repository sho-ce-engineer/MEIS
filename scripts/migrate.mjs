// DBに未適用のマイグレーションを適用する。Renderのビルドコマンドから、ビルドの成功後に実行する。
// drizzle-kitはdevDependenciesで、本番のインストールに入るとは限らないため、drizzle-ormのmigrateを使う。
import { fileURLToPath } from 'node:url';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';

const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));

const listAppliedMigrations = async (client) => {
  const { rows: tables } = await client.query(
    "SELECT to_regclass('drizzle.__drizzle_migrations') AS name",
  );
  if (!tables[0].name) return [];

  const { rows } = await client.query(
    'SELECT created_at FROM drizzle.__drizzle_migrations ORDER BY created_at',
  );
  return rows.map((row) => Number(row.created_at));
};

/**
 * 0000 は既存のDBから取り込んだもので、全体がコメントアウトされていて実行できない。
 * テーブルがあるのに適用の記録が無いDBでは、0000 を適用済みと記録し、0001 から適用されるようにする。
 */
const recordBaseline = async (client, baseline) => {
  const { rows } = await client.query(
    "SELECT to_regclass('public.facilities') AS name",
  );
  if (!rows[0].name) {
    throw new Error(
      'テーブルが無いDBです。接続先を確かめてください（空のDBへの適用には対応していません）',
    );
  }

  await client.query('BEGIN');
  try {
    await client.query('CREATE SCHEMA IF NOT EXISTS drizzle');
    await client.query(`CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )`);
    await client.query(
      'INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2)',
      [baseline.hash, baseline.folderMillis],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
  console.log('[migrate] 0000 を適用済みとして記録しました');
};

// 接続の設定は server/config/db.ts と同じにする
const client = new pg.Client({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE,
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  ssl:
    process.env.PGSSLMODE === 'disable' ? false : { rejectUnauthorized: false },
});

try {
  await client.connect();

  const before = await listAppliedMigrations(client);
  if (before.length === 0) {
    const [baseline] = readMigrationFiles({ migrationsFolder });
    await recordBaseline(client, baseline);
  }

  // 未適用の分をまとめて1つのトランザクションで適用する。途中で失敗したら、全部取り消される
  const recorded = (await listAppliedMigrations(client)).length;
  await migrate(drizzle(client), { migrationsFolder });
  const applied = (await listAppliedMigrations(client)).length - recorded;
  console.log(`[migrate] ${applied}件のマイグレーションを適用しました`);
} catch (error) {
  console.error('[migrate] マイグレーションに失敗しました:', error);
  process.exitCode = 1;
} finally {
  await client.end();
}
