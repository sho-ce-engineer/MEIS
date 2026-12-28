import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import {
  migrationsFolder,
  readBaselineStatements,
} from '../support/createDatabase';

const MIGRATION_NAME = 'reshape_inspection_items';

const readMigration = (tag: string) =>
  readFile(`${migrationsFolder}/${tag}.sql`, 'utf8');

// DBを作るため、CIでは既定の5秒を超えることがある
it('点検項目の、文言と部品の名前で保存した値を置き換え、対応に無い値は変えない', async () => {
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
    INSERT INTO inspection_items
      (facility_code, inspection_item_id, inspection_item, inspection_component_type,
       inspection_item_category, inspection_type)
    VALUES
      ('A', '1', '項目', 'InspectionCustomCheck', '外装点検', '日常点検'),
      ('A', '2', '項目', 'InspectionCustomNumber', '機能点検', '定期点検'),
      ('A', '3', '項目', 'InspectionCustomDate', '実測点検', '日常点検'),
      ('A', '4', '項目', NULL, '警報点検', '日常点検'),
      ('A', '5', '項目', 'その他', 'その他', 'その他');
  `);

  await client.exec(await readMigration(tags[target] ?? ''));

  const { rows } = await client.query(
    `SELECT inspection_component_type, inspection_item_category, inspection_type, deleted_at
     FROM inspection_items ORDER BY inspection_item_id`,
    [],
    { rowMode: 'array' },
  );
  expect(rows).toEqual([
    ['check', 'exterior', 'daily', null],
    ['number', 'function', 'periodic', null],
    ['date', 'measurement', 'daily', null],
    [null, 'alarm', 'daily', null],
    ['その他', 'その他', 'その他', null],
  ]);

  await client.close();
}, 30_000);
