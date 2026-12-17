import { Database } from 'bun:sqlite';
import path from 'node:path';

const DEFAULT_DB_PATH = path.resolve(
  import.meta.dir,
  '..',
  '..',
  '..',
  '..',
  'database',
  '.data',
  'steam.db',
);

const dbPath = process.env.DATABASE_PATH ?? DEFAULT_DB_PATH;

export const db = new Database(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);
