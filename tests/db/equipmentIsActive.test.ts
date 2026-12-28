import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import {
  migrationsFolder,
  readBaselineStatements,
} from '../support/createDatabase';

const MIGRATION_NAME = 'replace_equipment_status_with_is_active';

const readMigration = (tag: string) =>
  readFile(`${migrationsFolder}/${tag}.sql`, 'utf8');

it('今ある稼働状況の値を、equipment_is_activeに引き継ぐ', async () => {
  const journal: { entries: { tag: string }[] } = JSON.parse(
    await readFile(`${migrationsFolder}/meta/_journal.json`, 'utf8'),
  );
  const tags = journal.entries.map(({ tag }) => tag);
  const target = tags.findIndex((tag) => tag.endsWith(MIGRATION_NAME));

  const client = await PGlite.create();
  for (const statement of await readBaselineStatements()) {
    await client.exec(statement);
  }
  for (const tag of tags.slice(1, target)) {
    await client.exec(await readMigration(tag));
  }
  await client.exec(`
    INSERT INTO facilities (facility_code, facility_name) VALUES ('A', 'A病院');
    INSERT INTO equipment_ledger
      (equipment_id, equipment_name, facility_code, equipment_status)
    VALUES
      ('1-active', '機器', 'A', 'active'),
      ('2-inactive', '機器', 'A', 'inactive'),
      ('3-null', '機器', 'A', NULL),
      ('4-empty', '機器', 'A', '');
  `);

  await client.exec(await readMigration(tags[target] ?? ''));

  const { rows } = await client.query(
    'SELECT equipment_id, equipment_is_active FROM equipment_ledger ORDER BY equipment_id',
  );
  expect(rows).toEqual([
    { equipment_id: '1-active', equipment_is_active: true },
    { equipment_id: '2-inactive', equipment_is_active: false },
    { equipment_id: '3-null', equipment_is_active: true },
    { equipment_id: '4-empty', equipment_is_active: true },
  ]);

  await client.close();
}, 30_000);
