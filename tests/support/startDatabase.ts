import type { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createDatabase } from './createDatabase';

export interface TestDatabase {
  client: PGlite;
  /** アプリの接続先（server/config/db.ts が読む環境変数） */
  env: Record<string, string>;
  stop: () => Promise<void>;
}

interface MessageQueue {
  enqueue(
    handlerId: number,
    message: Uint8Array,
    onData: (data: Uint8Array) => void,
  ): Promise<number>;
}

/** 値を渡す問い合わせのうち、Syncより前のメッセージ（Parse・Bind・Close・Describe・Execute） */
const UNFINISHED_MESSAGES = new Set([...'PBCDE'].map((c) => c.charCodeAt(0)));

/**
 * PGliteは1つのセッションをすべての接続で共有し、pglite-socketはメッセージを1つずつ
 * 順番に処理する。そのままだと、ある接続のParseとBindの間に別の接続のParseが入り、
 * 問い合わせが入れ替わる。Syncまでをためて、1回分をまとめて処理させる。
 */
const keepQueriesTogether = (server: PGLiteSocketServer) => {
  // biome-ignore lint/complexity/useLiteralKeys: privateのため、この書き方でだけ読める
  const queue: MessageQueue = server['queryQueue'];
  const enqueue = queue.enqueue.bind(queue);
  const unfinished = new Map<number, Uint8Array[]>();

  queue.enqueue = async (handlerId, message, onData) => {
    const messages = [...(unfinished.get(handlerId) ?? []), message];
    if (UNFINISHED_MESSAGES.has(message[0] ?? 0)) {
      unfinished.set(handlerId, messages);
      return 0;
    }
    unfinished.delete(handlerId);
    return enqueue(handlerId, Buffer.concat(messages), onData);
  };
};

/** 空のDBを、アプリが pg で普通につなげる形で起動する。portを省くと空きポートを使う */
export const startDatabase = async (port = 0): Promise<TestDatabase> => {
  const client = await createDatabase();
  const server = new PGLiteSocketServer({
    db: client,
    host: '127.0.0.1',
    port,
    maxConnections: 20,
  });
  keepQueriesTogether(server);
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
