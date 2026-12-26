import { DrizzleQueryError } from 'drizzle-orm/errors';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import pool from '~/server/config/db';
import * as schema from './schema';

/** 新しいコードでは直接読み込まず、getDb() を使う */
export const db = drizzle(pool, { schema });

/**
 * DBの接続を受け取る唯一の入口。リクエストの処理の中で呼ぶ。
 * 接続の作り方が実行環境で変わるため、モジュールの読み込み時に結果を変数へ入れて使い回さない。
 */
export const getDb = () => db;

export const DatabaseError = pg.DatabaseError;
export { DrizzleQueryError };
