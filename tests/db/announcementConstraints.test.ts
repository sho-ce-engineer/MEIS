import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { createDatabase, migrationsFolder } from '../support/createDatabase';

// DBを作るため、CIでは既定の5秒を超えることがある
it('0008は、制約に合わない既読の記録だけを片付けてから制約を付ける', async () => {
  const client = await createDatabase();
  // 0008を適用する前の形に戻す
  await client.exec(`
    ALTER TABLE user_notifications
      DROP CONSTRAINT user_notifications_announcement_id_fkey,
      DROP CONSTRAINT user_notifications_user_id_announcement_id_key;
    ALTER TABLE announcements
      DROP CONSTRAINT announcements_importance_level_check;

    INSERT INTO facilities (facility_code, facility_name) VALUES ('A', 'A病院');
    INSERT INTO users (user_id, user_name, user_email, facility_code, user_role, password)
      VALUES ('u1', 'u1', 'u1@example.com', 'A', 'general', '-'),
             ('u2', 'u2', 'u2@example.com', 'A', 'general', '-');
    INSERT INTO announcements (id, title, message)
      VALUES (1, 'お知らせ1', '本文'), (2, 'お知らせ2', '本文');
    INSERT INTO user_notifications (id, user_id, announcement_id, is_viewed, viewed_at)
      VALUES (1, 'u1', 1, true, '2026-05-02T00:00:00Z'),
             (2, 'u1', 1, true, '2026-05-01T00:00:00Z'),
             (3, 'u1', 1, false, '2026-04-01T00:00:00Z'),
             (4, 'u1', 2, true, '2026-05-03T00:00:00Z'),
             (5, 'u2', 1, true, '2026-05-04T00:00:00Z'),
             (6, 'u2', 2, NULL, NULL),
             (7, 'u2', 99, true, '2026-05-05T00:00:00Z');
  `);

  await client.exec(
    await readFile(
      `${migrationsFolder}/0008_add_announcement_constraints.sql`,
      'utf8',
    ),
  );

  const { rows } = await client.query<{ id: number }>(
    'SELECT id FROM user_notifications ORDER BY id',
  );
  expect(rows.map(({ id }) => id)).toEqual([2, 4, 5]);
  const { rows: announcements } = await client.query(
    'SELECT id FROM announcements',
  );
  expect(announcements).toHaveLength(2);

  await client.close();
}, 30_000);
