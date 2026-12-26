import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { generateDrizzleJson, generateMigration } from 'drizzle-kit/api';
import { expect, it } from 'vitest';
import * as schema from '~/server/db/schema';
import { createDatabase, migrationsFolder } from '../support/createDatabase';

const describeDatabase = async (client: PGlite) => {
  const { rows: columns } = await client.query(`
    SELECT table_name, column_name, data_type, character_maximum_length,
           is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public'
    ORDER BY table_name, column_name
  `);
  const { rows: constraints } = await client.query(`
    SELECT conrelid::regclass::text AS table_name, conname,
           pg_get_constraintdef(oid) AS definition
    FROM pg_constraint
    WHERE connamespace = 'public'::regnamespace
    ORDER BY table_name, conname
  `);
  const { rows: indexes } = await client.query(`
    SELECT tablename, indexname, indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
    ORDER BY tablename, indexname
  `);
  return { columns, constraints, indexes };
};

// DBを2つ作るため、CIでは既定の5秒を超えることがある
it('空のDBにすべてのマイグレーションを適用すると、schema.tsと同じ形になる', async () => {
  const migrated = await createDatabase();

  const expected = await PGlite.create();
  const statements = await generateMigration(
    generateDrizzleJson({}),
    generateDrizzleJson(schema),
  );
  for (const statement of statements) {
    await expected.exec(statement);
  }

  expect(await describeDatabase(migrated)).toEqual(
    await describeDatabase(expected),
  );

  await migrated.close();
  await expected.close();
}, 30_000);

it('適用済みと記録しているDBがあるため、0000のファイルは変わっていない', async () => {
  const file = await readFile(
    `${migrationsFolder}/0000_tricky_albert_cleary.sql`,
  );
  expect(createHash('sha256').update(file).digest('hex')).toBe(
    '734e2ccd250e893496296618c1f660814b40aaae87fd075b72a0ea88e69183cc',
  );
});
