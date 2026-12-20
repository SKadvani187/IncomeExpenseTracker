import {
  checkEntry,
  minor,
  movement,
  validDay,
  type Entry,
  type Mapping,
  type Model,
} from './ledger';

export const fields = ['date', 'description', 'amount', 'debit', 'credit'] as const;
export type DateOrder = 'ask' | 'DMY' | 'MDY';
export type Table = { header: string[]; rows: string[][] };
const aliases: Record<keyof Mapping, string[]> = {
  date: ['date', 'booking date', 'posting date', 'transaction date', 'txn date', 'value date'],
  description: [
    'description',
    'narration',
    'merchant',
    'particulars',
    'details',
    'transaction details',
    'memo',
  ],
  amount: ['amount', 'signed amount', 'transaction amount', 'net amount'],
  debit: [
    'debit',
    'debits',
    'withdrawal',
    'withdrawals',
    'withdrawal amount',
    'money out',
    'debit amount',
  ],
  credit: [
    'credit',
    'credits',
    'deposit',
    'deposits',
    'deposit amount',
    'money in',
    'credit amount',
  ],
};
export function detect(header: string[]): Mapping {
  const names = header.map((s) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[()._]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  return Object.fromEntries(
    fields.map((f) => [f, names.findIndex((c) => aliases[f].includes(c))]),
  ) as Mapping;
}
export function mappingOK(m: Mapping) {
  const active = [
    m.date,
    m.description,
    ...(m.amount >= 0 ? [m.amount] : [m.debit, m.credit].filter((n) => n >= 0)),
  ];
  return (
    active.length >= 3 && active.every((n) => n >= 0) && new Set(active).size === active.length
  );
}
export function asTable(input: string[][]): Table {
  const lines = input.filter((row) => row.some((v) => v.trim()));
  if (lines.length < 2) throw Error('The statement needs a header and at least one transaction.');
  const found = lines.slice(0, 25).findIndex((row) => mappingOK(detect(row)));
  const start = found >= 0 ? found : 0;
  return { header: lines[start], rows: lines.slice(start + 1) };
}
export function pdfTable(text: string): Table {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const headerPattern = /^date\s+(?:description|narration)\s+(?:amount|debit\s+credit)$/i;
  const start = lines.findIndex((l) => headerPattern.test(l));
  if (start < 0)
    throw Error(
      'This PDF layout could not be read. Export a CSV or Excel statement from your bank.',
    );
  const separate = /debit/i.test(lines[start]) && /credit/i.test(lines[start]);
  const moneyToken = '(?:[-+()]?[\\d,]+(?:\\.\\d+)?\\)?|[-—])';
  const pattern = new RegExp(
    '^(\\S+)\\s+(.+?)\\s+(' + moneyToken + ')' + (separate ? '\\s+(' + moneyToken + ')' : '') + '$',
  );
  const rows: string[][] = [];
  for (const line of lines.slice(start + 1)) {
    if (/^(?:page\s+\d+|date\s+(description|narration))/i.test(line)) continue;
    const match = line.match(pattern);
    rows.push(match ? match.slice(1) : [line]);
  }
  if (!rows.some((row) => row.length > 1))
    throw Error('No readable transactions in this PDF. Try a CSV or Excel export.');
  return {
    header: separate
      ? ['Date', 'Description', 'Debit', 'Credit']
      : ['Date', 'Description', 'Amount'],
    rows,
  };
}
function parseDay(value: string, order: DateOrder) {
  if (validDay(value)) return value;
  const m = value.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
  if (!m) throw Error('Unrecognized date: ' + value);
  const a = Number(m[1]),
    b = Number(m[2]);
  if (a <= 12 && b <= 12 && a !== b && order === 'ask')
    throw Error('Choose day/month or month/day to resolve ' + value + '.');
  const dmy = order === 'ask' ? b <= 12 : order === 'DMY';
  const day = [
    m[3],
    String(dmy ? b : a).padStart(2, '0'),
    String(dmy ? a : b).padStart(2, '0'),
  ].join('-');
  if (!validDay(day)) throw Error('Invalid date: ' + value);
  return day;
}
function signed(value: string, currency: string) {
  if (!value || /^[-—]$/.test(value)) return 0;
  if (!/^(?:[-+]?\d[\d,]*(?:\.\d+)?|\(\d[\d,]*(?:\.\d+)?\))$/.test(value))
    throw Error('Invalid amount: ' + value);
  const raw = value.replace(/[-+()]/g, '');
  if (
    raw.includes(',') &&
    !/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw) &&
    !/^\d{1,2}(,\d{2})*,\d{3}(\.\d+)?$/.test(raw)
  )
    throw Error('Check amount separators: ' + value);
  return (/^[-(]/.test(value) ? -1 : 1) * minor(raw.replace(/,/g, ''), currency);
}
export type Review = {
  key: string;
  raw: string[];
  error?: string;
  entry?: Entry;
  candidates: string[];
  action: 'add' | 'match' | 'skip';
  target: string;
};
export function preview(
  table: Table,
  mapping: Mapping,
  order: DateOrder,
  model: Model,
  account: string,
  newId: () => string,
): Review[] {
  const occurrences = new Map<string, number>(),
    reserved = new Set<string>();
  const byId = new Map(model.entries.map((e) => [e.id, e]));
  const byMovement = new Map<string, Entry[]>();
  for (const entry of model.entries) {
    if (entry.account !== account) continue;
    const key = entry.day + '/' + movement(entry);
    const group = byMovement.get(key);
    if (group) group.push(entry);
    else byMovement.set(key, [entry]);
  }
  return table.rows.map((raw) => {
    const identity = JSON.stringify([account, table.header, raw]);
    const index = occurrences.get(identity) ?? 0;
    occurrences.set(identity, index + 1);
    const row: Review = {
      key: JSON.stringify([identity, index]),
      raw,
      candidates: [],
      action: 'skip',
      target: '',
    };
    try {
      if (!mappingOK(mapping)) throw Error('Map the date, description and amount columns.');
      const read = (field: keyof Mapping) => raw[mapping[field]]?.trim() ?? '';
      const day = parseDay(read('date'), order);
      let change: number;
      if (mapping.amount >= 0) change = signed(read('amount'), model.currency);
      else {
        const debit = signed(read('debit'), model.currency),
          credit = signed(read('credit'), model.currency);
        if (debit < 0 || credit < 0 || (debit && credit))
          throw Error('Check the debit and credit columns.');
        change = credit - debit;
      }
      if (!change || !read('description')) throw Error('Missing description or nonzero amount.');
      const kind = change < 0 ? 'expense' : 'income';
      row.entry = {
        id: newId(),
        day,
        kind,
        amount: Math.abs(change),
        account,
        category: kind === 'expense' ? 'Other expense' : 'Other income',
        note: read('description'),
        friend: '',
        payer: '',
        shares: {},
        received: false,
      };
      const known = model.matches[row.key];
      const matches = [...(byMovement.get(day + '/' + change) ?? [])];
      matches.sort(
        (a, b) => Number(b.note === row.entry!.note) - Number(a.note === row.entry!.note),
      );
      row.candidates = matches.map((e) => e.id);
      if (known && byId.has(known) && !row.candidates.includes(known))
        row.candidates.unshift(known);
      row.target =
        (row.candidates.includes(known) && !reserved.has(known)
          ? known
          : row.candidates.find((id) => !reserved.has(id))) ?? '';
      row.action = row.target ? 'match' : 'add';
      if (row.target) reserved.add(row.target);
    } catch (err) {
      row.error = (err as Error).message;
    }
    return row;
  });
}
export function confirmRows(model: Model, rows: Review[]) {
  const counts = { imported: 0, skipped: 0, unresolved: 0 };
  const used = new Set<string>();
  const existing = new Set(model.entries.map((e) => e.id));
  const additions: Entry[] = [];
  for (const row of rows) {
    if (!row.entry || row.error) {
      counts.unresolved++;
      continue;
    }
    if (row.action === 'skip') {
      counts.skipped++;
      continue;
    }
    if (row.action === 'match') {
      if (!row.target || used.has(row.target) || !existing.has(row.target))
        throw Error('Each matched statement row needs its own existing entry.');
      used.add(row.target);
      model.matches[row.key] = row.target;
      counts.skipped++;
      continue;
    }
    checkEntry(row.entry, model);
    if (!existing.has(row.entry.id)) {
      additions.push(row.entry);
      existing.add(row.entry.id);
      counts.imported++;
    } else counts.skipped++;
    model.matches[row.key] = row.entry.id;
  }
  model.entries = additions.concat(model.entries);
  return counts;
}
