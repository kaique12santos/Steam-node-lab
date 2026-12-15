import { Injectable, OnModuleDestroy } from '@nestjs/common';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  public readonly db: DatabaseSync;

  constructor() {
    const defaultDbPath = path.resolve(
      __dirname,
      '..',
      '..',
      '..',
      '..',
      '..',
      'database',
      '.data',
      'steam.db',
    );

    const dbPath = process.env.DATABASE_PATH ?? defaultDbPath;
    this.db = new DatabaseSync(dbPath);

    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
    `);
  }

  onModuleDestroy() {
    this.db.close();
  }
}