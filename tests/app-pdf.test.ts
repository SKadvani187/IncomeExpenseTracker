import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, monthly } from '../src/core/ledger';
import { appPdfReport, assignDirections } from '../src/core/appPdf';
import { confirmRows, detect, preview } from '../src/core/statements';

const customerReport = [
  'Customer activity | INR',
  'Date',
  'Details',
  'You Gave',
  'You Got',
  'Balance',
  '02 Nov 2026',
  'Supplies',
  '1,200.00',
  '-',
  '1,200.00',
  '04 Nov 2026',
  'Cash received',
  '-',
  '400.00',
  '800.00',
  'Page 1 of 2',
  'Date Details You Gave You Got Balance',
  '09 Nov 2026 Delivery 150.00 950.00',
  'Closing balance',
  '950.00',
].join('\n');

test('app report imports payments and preserves an unresolved direction until selected', () => {
  const report = appPdfReport(customerReport, 'INR');
  assert.equal(report.table.rows.length, 3);
  assert.deepEqual(report.pending, [{ index: 2, amount: '150.00' }]);
  const model = { ...initial(), currency: 'INR' };
  const mapping = detect(report.table.header);
  const read = (choices: Record<number, 'in' | 'out'>) =>
    preview(assignDirections(report, choices), mapping, 'ask', model, 'cash', () =>
      crypto.randomUUID(),
    );
  assert.ok(read({})[2].error);
  const resolved = read({ 2: 'out' });
  assert.deepEqual(
    resolved.map((r) => [r.entry?.kind, r.entry?.amount]),
    [
      ['expense', 120000],
      ['income', 40000],
      ['expense', 15000],
    ],
  );
  assert.deepEqual(confirmRows(model, resolved), { imported: 3, skipped: 0, unresolved: 0 });
  const month = monthly(model.entries, '2026-11');
  assert.equal(month.income, 40000);
  assert.equal(month.expense, 135000);
  assert.deepEqual(confirmRows(model, read({ 2: 'out' })), {
    imported: 0,
    skipped: 3,
    unresolved: 0,
  });
});

test('other app layouts preserve reversed columns, date ambiguity and payment labels', () => {
  const model = { ...initial(), currency: 'INR' };
  const read = (text: string) => {
    const { table } = appPdfReport(text, model.currency);
    return preview(table, detect(table.header), 'ask', model, 'bank', () => crypto.randomUUID());
  };
  const cash = read(
    'Date Particulars Cash In Cash Out\n2026-11-02 Sale ₹1,00,000.00 —\n2026-11-03 Lunch - ₹ 250\n03/04/2026 Lunch - 240',
  );
  assert.deepEqual(
    cash.slice(0, 2).map((r) => [r.entry?.kind, r.entry?.amount]),
    [
      ['income', 10000000],
      ['expense', 25000],
    ],
  );
  assert.match(cash[2].error!, /day\/month/);
  const typed = read(
    'Date Description Type Amount\n2026-11-02 Studio work Received 2500\n2026-11-03 Food Paid 450',
  );
  assert.deepEqual(
    typed.map((r) => [r.entry?.kind, r.entry?.note]),
    [
      ['income', 'Studio work'],
      ['expense', 'Food'],
    ],
  );
  const signed = read(
    'Date Details Signed Amount\n2026-11-01 Salary 3200\n2026-11-02 Food (85.75)',
  );
  assert.deepEqual(
    signed.map((r) => r.entry?.amount),
    [320000, 8575],
  );
});

test('summaries, conflicting cells, foreign currency and unknown layouts cannot add payments automatically', () => {
  const report = appPdfReport(
    'Date Details You Got You Gave Balance\n2026-11-02 Closing balance 0 0 500\n2026-11-03 Unclear 100 200 300\n2026-11-04 Missing 300\nTotal 100 200 300',
    'INR',
  );
  const model = { ...initial(), currency: 'INR' };
  const rows = preview(report.table, detect(report.table.header), 'ask', model, 'cash', () =>
    crypto.randomUUID(),
  );
  assert.deepEqual(confirmRows(model, rows), { imported: 0, skipped: 0, unresolved: 2 });
  assert.throws(() => appPdfReport(customerReport, 'USD'), /currency/);
  assert.throws(
    () => appPdfReport('Customer summary\nName Balance\nAlex 300', 'INR'),
    /transaction table/,
  );
});

test('a row with an unsupported date cannot overwrite the amount on the preceding date', () => {
  const report = appPdfReport(
    'Date Details Signed Amount\n2026-11-02 Lunch -120\nNov 3, 2026 Sale 200',
    'INR',
  );
  assert.deepEqual(report.table.rows, [
    ['2026-11-02', 'Lunch', '120', ''],
    ['Nov 3, 2026 Sale 200'],
  ]);
});
