import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const DEFAULT_DB_PATH = path.resolve(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'database',
  '.data',
  'steam.db'
);

const dbPath = process.env.DATABASE_PATH ?? DEFAULT_DB_PATH;

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;
`);