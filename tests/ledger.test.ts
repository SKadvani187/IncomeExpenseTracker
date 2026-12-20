import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, unlinkSync, rmdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  balance,
  checkEntry,
  equalShares,
  expense,
  income,
  initial,
  ME,
  minor,
  monthly,
  movement,
  type Entry,
} from '../src/core/ledger';
import { openLedger, updateLedger, type Database } from '../src/core/storage';
import { csvTable, workbookTables } from '../src/core/readers';
import { confirmRows, detect, mappingOK, pdfTable, preview } from '../src/core/statements';

const model = () => ({ ...initial(), currency: 'INR' });
const entry = (opts: Partial<Entry> = {}): Entry => ({
  id: crypto.randomUUID(),
  day: '2026-01-31',
  amount: 120000,
  account: 'bank',
  category: 'Food',
  kind: 'expense',
  note: 'Dinner',
  friend: '',
  payer: '',
  shares: {},
  received: false,
  ...opts,
});
const fixtures = (file: string) => readFileSync(join(process.cwd(), 'fixtures', file));
const harbor = () => csvTable(fixtures('harbor-debit-credit.csv').toString());
const orchard = () => workbookTables(fixtures('orchard-signed.xlsx'))[0].table;
const uid = () => crypto.randomUUID();

test('January and February totals reconcile with local-calendar history after editing', () => {
  const m = model(),
    jan = entry(),
    feb = entry({ kind: 'income', category: 'Salary', day: '2026-02-01', amount: 320000 });
  m.entries = [jan, feb];
  assert.deepEqual(monthly(m.entries, '2026-01'), { rows: [jan], expense: 120000, income: 0 });
  assert.deepEqual(monthly(m.entries, '2026-02'), { rows: [feb], expense: 0, income: 320000 });
  jan.day = '2026-02-01';
  assert.equal(monthly(m.entries, '2026-01').rows.length, 0);
  assert.equal(monthly(m.entries, '2026-02').expense, 120000);
  assert.throws(() => checkEntry({ ...jan, day: '2026-02-31' }, m));
});
test('currency precision, split rounding and category validation', () => {
  assert.equal(minor('1.03', 'INR'), 103);
  assert.equal(minor('30', 'JPY'), 30);
  assert.equal(minor('2.007', 'KWD'), 2007);
  assert.throws(() => minor('1.03', 'JPY'));
  assert.throws(() => minor('9007199254740992', 'USD'));
  assert.deepEqual(equalShares(100, ['self', 'a', 'b']), { self: 34, a: 33, b: 33 });
  assert.throws(() => checkEntry(entry({ category: 'Salary' }), model()));
});
test('two bank layouts import, repeat imports match and add zero duplicates', () => {
  const m = model();
  for (const table of [harbor(), orchard()]) {
    const mapping = detect(table.header);
    assert.ok(mappingOK(mapping));
    const rows = preview(table, mapping, 'ask', m, 'bank', uid);
    assert.deepEqual(confirmRows(m, rows), {
      imported: table.rows.length,
      skipped: 0,
      unresolved: 0,
    });
    const again = preview(table, mapping, 'ask', m, 'bank', uid);
    assert.ok(again.every((r) => r.action === 'match'));
    assert.deepEqual(confirmRows(m, again), {
      imported: 0,
      skipped: table.rows.length,
      unresolved: 0,
    });
  }
  assert.equal(m.entries.length, 5);
  assert.equal(m.entries.find((e) => e.note === 'Corner market')?.amount, 8575);
  assert.equal(m.entries.find((e) => e.note === 'Design salary')?.day, '2026-02-01');
});
test('manual mapping, ambiguous dates, genuine identical purchases and row exclusions', () => {
  const m = model(),
    t = csvTable(fixtures('custom-columns.csv').toString());
  const mapping = { date: 0, description: 1, amount: 2, debit: -1, credit: -1 };
  assert.equal(mappingOK(detect(t.header)), false);
  assert.ok(preview(t, mapping, 'ask', m, 'bank', uid).every((r) => r.error));
  const manual = entry({ day: '2026-04-03', amount: 1250, note: 'Corner cafe' });
  m.entries.push(manual);
  const rows = preview(t, mapping, 'DMY', m, 'bank', uid);
  assert.deepEqual(
    rows.map((r) => r.action),
    ['match', 'add', 'add'],
  );
  rows[2].action = 'skip';
  rows[1].entry!.category = 'Food';
  assert.deepEqual(confirmRows(m, rows), { imported: 1, skipped: 2, unresolved: 0 });
  const repeat = preview(t, mapping, 'DMY', m, 'bank', uid);
  assert.notEqual(repeat[0].target, repeat[1].target);
  assert.equal(m.entries.length, 2);
});
test('shared dinner, partial and final repayments, statement matching and gift tags', () => {
  const m = model();
  m.friends.push({ id: 'alex', name: 'Alex' });
  const bill = entry({ kind: 'split', payer: ME, shares: { self: 60000, alex: 60000 } });
  function verify(cash: number, owed: number) {
    assert.equal(
      m.entries.reduce((s, e) => s + movement(e), 0),
      cash,
    );
    assert.equal(balance(m.entries, 'alex'), owed);
    assert.equal(
      m.entries.reduce((s, e) => s + expense(e), 0),
      60000,
    );
    assert.equal(
      m.entries.reduce((s, e) => s + income(e), 0),
      0,
    );
  }
  checkEntry(bill, m);
  m.entries.push(bill);
  verify(-120000, 60000);
  const partial = entry({
    kind: 'repayment',
    received: true,
    friend: 'alex',
    day: '2026-02-01',
    amount: 20000,
    category: '',
  });
  m.entries.push(partial);
  verify(-100000, 40000);
  m.entries.push({ ...partial, id: uid(), day: '2026-02-02', amount: 40000 });
  verify(-60000, 0);
  const t = harbor(),
    rows = preview(t, detect(t.header), 'ask', m, 'bank', uid);
  assert.deepEqual(confirmRows(m, rows), { imported: 0, skipped: 3, unresolved: 0 });
  verify(-60000, 0);
  m.entries.push(entry({ friend: 'alex', note: 'Gift' }));
  assert.equal(balance(m.entries, 'alex'), 0);
  const other = entry({ kind: 'split', payer: 'alex', shares: { self: 30000, alex: 90000 } });
  assert.equal(movement(other), 0);
  assert.equal(expense(other), 30000);
  assert.equal(balance([other], 'alex'), -30000);
});
test('text PDF layouts parse, unsupported text reports an error, malformed rows stay visible', () => {
  const t = pdfTable(
    'Mill Bank\nDate  Description  Amount\n2026-02-03  Museum entry  -20.50\n2026-02-04  Workshop stipend  155.00\nfragment',
  );
  const rows = preview(t, detect(t.header), 'ask', model(), 'bank', uid);
  assert.deepEqual(confirmRows(model(), rows), { imported: 2, skipped: 0, unresolved: 1 });
  assert.equal(rows[0].entry?.amount, 2050);
  assert.throws(() => pdfTable('scanned image'));
  const split = pdfTable('Date Narration Debit Credit\n2026-01-31 Dinner 1200.00 -');
  assert.equal(
    preview(split, detect(split.header), 'ask', model(), 'bank', uid)[0].entry?.amount,
    120000,
  );
});
function sqlite(path: string) {
  const db = new DatabaseSync(path);
  const adapter: Database = {
    execSync: (sql) => db.exec(sql),
    getFirstSync: <T>(sql: string) => (db.prepare(sql).get() ?? null) as T | null,
    runSync: (sql, ...args) => db.prepare(sql).run(...args),
    withTransactionSync(fn) {
      db.exec('BEGIN');
      try {
        fn();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return { db, adapter };
}
test('closing and reopening a real SQLite file offline retains the ledger and import links', () => {
  const dir = mkdtempSync(join(tmpdir(), 'daybook-')),
    path = join(dir, 'ledger.sqlite');
  let handle = sqlite(path);
  try {
    openLedger(handle.adapter);
    const before = updateLedger(handle.adapter, (m) => {
      m.currency = 'INR';
      m.categories.push({ id: 'dining', name: 'Dining', type: 'expense' });
      m.friends.push({ id: 'alex', name: 'Alex' });
      m.entries.push(
        entry({
          category: 'dining',
          kind: 'split',
          payer: ME,
          shares: { self: 60000, alex: 60000 },
        }),
      );
      const t = harbor(),
        mapping = detect(t.header);
      m.mappings['harbor'] = mapping;
      confirmRows(m, preview(t, mapping, 'ask', m, 'bank', uid).slice(0, 1));
    });
    assert.throws(() =>
      updateLedger(handle.adapter, (m) => {
        m.entries = [];
        throw Error('Interrupted import');
      }),
    );
    handle.db.close();
    handle = sqlite(path);
    const after = openLedger(handle.adapter);
    assert.deepEqual(after, before);
    assert.equal(balance(after.entries, 'alex'), 60000);
    const t = harbor();
    assert.equal(preview(t, after.mappings.harbor, 'ask', after, 'bank', uid)[0].action, 'match');
  } finally {
    handle.db.close();
    for (const file of [path, path + '-wal', path + '-shm']) if (existsSync(file)) unlinkSync(file);
    rmdirSync(dir);
  }
});
