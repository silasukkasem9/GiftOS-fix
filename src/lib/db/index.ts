import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DB_PATH = path.join(process.cwd(), 'data', 'giftos.db');
const SCHEMA_PATH = path.join(process.cwd(), 'src', 'lib', 'db', 'schema.sql');
const SEED_PATH = path.join(process.cwd(), 'src', 'lib', 'db', 'seed.sql');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;

  // Ensure data directory exists
  const dataDir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');

  // Run schema + seed on fresh DB
  const isNew = !fs.existsSync(DB_PATH) || _db.prepare("SELECT count(*) as c FROM sqlite_master WHERE type='table' AND name='settings'").get() as any;
  
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  _db.exec(schema);

  // Check if seed was already applied
  const seeded = (_db.prepare("SELECT value FROM settings WHERE key='store_name'").get() as any);
  if (!seeded) {
    const seed = fs.readFileSync(SEED_PATH, 'utf-8');
    _db.exec(seed);
  }

  return _db;
}

export function closeDb() {
  if (_db) {
    _db.close();
    _db = null;
  }
}

// Typed query helpers
export function dbGet<T>(sql: string, params: unknown[] = []): T | undefined {
  return getDb().prepare(sql).get(...params) as T | undefined;
}

export function dbAll<T>(sql: string, params: unknown[] = []): T[] {
  return getDb().prepare(sql).all(...params) as T[];
}

export function dbRun(sql: string, params: unknown[] = []) {
  return getDb().prepare(sql).run(...params);
}

export function dbTransaction<T>(fn: () => T): T {
  const db = getDb();
  return db.transaction(fn)();
}
