import type { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createDatabase } from './createDatabase';

export interface TestDatabase {
  client: PGlite;
  /** アプリの接続先（server/config/db.ts が読む環境変数） */
  env: Record<string, string>;
  stop: () => Promise<void>;
}

/** 空のDBを、アプリが pg で普通につなげる形で起動する。portを省くと空きポートを使う */
export const startDatabase = async (port = 0): Promise<TestDatabase> => {
  const client = await createDatabase();
  const server = new PGLiteSocketServer({
    db: client,
    host: '127.0.0.1',
    port,
    maxConnections: 20,
  });
  await server.start();

  return {
    client,
    env: {
      PGHOST: '127.0.0.1',
      PGPORT: server.getServerConn().split(':').at(-1) ?? '',
      PGDATABASE: 'postgres',
      PGUSER: 'postgres',
      PGPASSWORD: 'postgres',
      PGSSLMODE: 'disable',
    },
    stop: async () => {
      await server.stop();
      await client.close();
    },
  };
};
