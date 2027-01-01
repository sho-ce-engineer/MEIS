import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterEach, beforeEach, expect, it } from 'vitest';
import {
  migrationsFolder,
  readBaselineStatements,
} from '../support/createDatabase';

const MIGRATION_NAME = 'reshape_issues';

const readMigration = (tag: string) =>
  readFile(`${migrationsFolder}/${tag}.sql`, 'utf8');

let client: PGlite;
let targetMigration: string;

beforeEach(async () => {
  const journal: { entries: { tag: string }[] } = JSON.parse(
    await readFile(`${migrationsFolder}/meta/_journal.json`, 'utf8'),
  );
  const tags = journal.entries.map(({ tag }) => tag);
  const target = tags.findIndex((tag) => tag.endsWith(MIGRATION_NAME));
  targetMigration = await readMigration(tags[target] ?? '');

  client = await PGlite.create();
  for (const statement of await readBaselineStatements()) {
    await client.exec(statement);
  }
  for (const tag of tags.slice(1, target)) {
    await client.exec(await readMigration(tag));
  }
  await client.exec(`
    INSERT INTO facilities (facility_code, facility_name)
    VALUES ('A', 'A病院'), ('B', 'B病院');
    INSERT INTO users
      (user_id, user_name, user_email, facility_code, user_role, password)
    VALUES
      ('tanaka-a', '田中', 'tanaka-a@example.com', 'A', 'general', 'x'),
      ('tanaka-b', '田中', 'tanaka-b@example.com', 'B', 'general', 'x'),
      ('sato-1', '佐藤', 'sato-1@example.com', 'A', 'general', 'x'),
      ('sato-2', '佐藤', 'sato-2@example.com', 'A', 'general', 'x');
    INSERT INTO equipment_ledger (equipment_id, equipment_name, facility_code)
    VALUES ('ME-001', '機器', 'A'), ('ME-001', '機器', 'B');
  `);
}, 30_000);

afterEach(() => client.close());

const addOldIssue = (issueId: string, facilityCode: string, reporter: string) =>
  client.query(
    `INSERT INTO issues
       (issue_id, reported_date, reporter, facility_code, equipment_id, location, description)
     VALUES ($1, '2026-04-01T00:00:00Z', $2, $3, 'ME-001', 'ICU', '電源が入らない')`,
    [issueId, reporter, facilityCode],
  );

it('報告者の名前を同じ施設のユーザーのIDに置き換え、ほかの値は引き継ぐ', async () => {
  await addOldIssue('issue-a', 'A', '田中');
  await addOldIssue('issue-b', 'B', '田中');

  await client.exec(targetMigration);

  const { rows } = await client.query('SELECT * FROM issues ORDER BY issue_id');
  const inherited = {
    responded_at: new Date('2026-04-01T00:00:00Z'),
    equipment_id: 'ME-001',
    location: 'ICU',
    description: '電源が入らない',
    // 前の報告ではわからない値
    equipment_serial_number: null,
    created_at: null,
  };
  expect(rows).toEqual([
    {
      ...inherited,
      issue_id: 'issue-a',
      facility_code: 'A',
      reporter_user_id: 'tanaka-a',
    },
    {
      ...inherited,
      issue_id: 'issue-b',
      facility_code: 'B',
      reporter_user_id: 'tanaka-b',
    },
  ]);
});

it.each([
  ['一致するユーザーがいない', '鈴木'],
  ['同じ名前のユーザーが2人いる', '佐藤'],
])('報告者の名前に%sと、適用を取り消し、元のデータを残す', async (_, reporter) => {
  await addOldIssue('issue-1', 'A', reporter);

  await expect(
    client.transaction((tx) => tx.exec(targetMigration)),
  ).rejects.toThrow('reporter_user_id');

  const { rows } = await client.query('SELECT issue_id, reporter FROM issues');
  expect(rows).toEqual([{ issue_id: 'issue-1', reporter }]);
});
