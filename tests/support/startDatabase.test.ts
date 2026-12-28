import { Socket } from 'node:net';
import pg from 'pg';
import { expect, it } from 'vitest';
import { startDatabase } from './startDatabase';

/**
 * pgは、1回の問い合わせを複数のメッセージに分けて書き込む。別のプロセスから
 * つなぐと、それらが少しずつ届くことがある。その届き方を必ず起こす。
 */
const createSlowSocket = () => {
  const socket = new Socket();
  const write = socket._write.bind(socket);
  socket._write = (...args) => setTimeout(() => write(...args), 1);
  socket._writev = undefined;
  return socket;
};

// DBを作るため、CIでは既定の5秒を超えることがある
it('複数の接続の問い合わせが少しずつ届いても、混ざらない', async () => {
  const { env, stop } = await startDatabase();
  const clients = Array.from(
    { length: 3 },
    () =>
      new pg.Client({
        host: env.PGHOST,
        port: Number(env.PGPORT),
        user: env.PGUSER,
        password: env.PGPASSWORD,
        database: env.PGDATABASE,
        stream: createSlowSocket,
      }),
  );

  try {
    await Promise.all(clients.map((client) => client.connect()));
    const received = await Promise.all(
      clients.map(async (client, index) => {
        // 接続ごとに、渡す値の個数を変える
        const values = ['a', 'b', 'c'].slice(0, index + 1);
        const params = values.map((_, i) => `$${i + 1}::text`);
        const results = new Set<string>();
        for (let i = 0; i < 20; i++) {
          const { rows } = await client.query(
            `SELECT concat(${params}) AS value`,
            values,
          );
          results.add(rows[0].value);
        }
        return [...results];
      }),
    );

    expect(received).toEqual([['a'], ['ab'], ['abc']]);
  } finally {
    await Promise.allSettled(clients.map((client) => client.end()));
    await stop();
  }
}, 30_000);
