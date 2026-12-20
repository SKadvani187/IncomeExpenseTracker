import { initial, type Model } from './ledger';

// Both Expo SQLite and the integration-test adapter implement this synchronous API.
export interface Database {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string): T | null;
  runSync(sql: string, ...args: string[]): unknown;
  withTransactionSync(fn: () => void): void;
}
export function openLedger(db: Database): Model {
  db.execSync(
    'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS ledger (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL)',
  );
  const row = db.getFirstSync<{ data: string }>('SELECT data FROM ledger WHERE id=1');
  return row ? JSON.parse(row.data) : initial();
}
export function updateLedger(db: Database, edit: (draft: Model) => void): Model {
  let next!: Model;
  db.withTransactionSync(() => {
    const row = db.getFirstSync<{ data: string }>('SELECT data FROM ledger WHERE id=1');
    next = row ? JSON.parse(row.data) : initial();
    edit(next);
    db.runSync(
      'INSERT INTO ledger(id,data) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
      JSON.stringify(next),
    );
  });
  return next;
}
