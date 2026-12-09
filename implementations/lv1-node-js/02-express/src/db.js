import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const defaultDbPath = fileURLToPath(
  new URL('../../../../database/.data/steam.db', import.meta.url)
);

const dbPath = process.env.DATABASE_PATH || defaultDbPath;

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);

export function runInTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}