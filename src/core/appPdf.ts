import { validDay } from './ledger';
import type { Table } from './statements';

type Direction = 'out' | 'in';
type Layout = { amounts: (Direction | 'amount' | 'signed')[]; balance: boolean; type: boolean };
export type AppReport = {
  table: Table;
  pending: { index: number; amount: string }[];
};

const outgoing = 'you gave|gave|paid out|money out|cash out|payment out|paid|expense|expenses';
const incoming = 'you got|you received|got|money in|cash in|payment in|received|income';
const direction = (label: string): Direction =>
  new RegExp('^(?:' + outgoing + ')$', 'i').test(label) ? 'out' : 'in';
const labels = '(?:' + outgoing + '|' + incoming + ')';
const heading = new RegExp(
  '^(?:transaction )?date(?: (?:details|description|particulars|remarks|note|category|party name|customer name))* ' +
    '(?:(' +
    labels +
    ') (' +
    labels +
    ')|(?:(type|direction) )?(signed amount|amount))' +
    '(?: (running balance|balance))?$',
  'i',
);
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const dateAtStart =
  /^(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4}|\d{1,2}[ -](?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[, -]+\d{4})(?=\s|$)/i;
const numberCell = /^(?:[-+]?[\d,]+(?:\.\d+)?|\([\d,]+(?:\.\d+)?\)|[-–—])$/;
const isDash = (value: string) => /^[-–—]$/.test(value);
const currencyPattern = /₹|\bINR\b|\bRs\b\.?|\bUSD\b|\bEUR\b|€|\bGBP\b|£|\bCAD\b|\bAUD\b|\bJPY\b/gi;
function currencyCode(mark: string) {
  if (/^(?:₹|rs\.?)$/i.test(mark)) return 'INR';
  if (mark === '€') return 'EUR';
  if (mark === '£') return 'GBP';
  return mark.toUpperCase();
}
function headingText(value: string) {
  return value
    .replace(currencyPattern, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function readHeading(lines: string[], start: number) {
  if (!/^(?:transaction\s+)?date\b/i.test(lines[start])) return;
  for (let count = 1; count <= 8 && start + count <= lines.length; count++) {
    const header = headingText(lines.slice(start, start + count).join(' '));
    const match = heading.exec(header);
    if (!match) continue;
    // Some PDF readers put the final column heading on its own line.
    if (/^(?:running|(?:running )?balance)$/i.test(headingText(lines[start + count] ?? '')))
      continue;
    const amounts: Layout['amounts'] = match[1]
      ? [direction(match[1]), direction(match[2])]
      : [match[4].toLowerCase() === 'signed amount' ? 'signed' : 'amount'];
    if (amounts.length === 2 && amounts[0] === amounts[1]) return;
    return { layout: { amounts, balance: !!match[5], type: !!match[3] }, count };
  }
}

function calendarDate(value: string) {
  const named = value.match(/^(\d{1,2})[ -]([a-z]+)[, -]+(\d{4})$/i);
  if (!named) return value;
  const month = months.indexOf(named[2].slice(0, 3).toLowerCase()) + 1;
  const iso = [named[3], String(month).padStart(2, '0'), named[1].padStart(2, '0')].join('-');
  return validDay(iso) ? iso : value;
}

const summary =
  /^(?:(?:opening|closing|running|net|previous|current|available|outstanding) balance|balance (?:brought|carried) forward|(?:grand |sub)?total(?: you gave| you got| paid| received| amount)?)(?=\s|:|$)/i;

export function appPdfReport(text: string, currency: string): AppReport {
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.replace(/[|\t]/g, ' ').trim())
    .filter(Boolean);
  const marks = text.match(currencyPattern) ?? [];
  if (marks.some((mark) => currencyCode(mark) !== currency)) {
    throw Error(
      'The report contains a currency different from your ledger (' +
        currency +
        '). Choose a report in the same currency.',
    );
  }
  const report: AppReport = {
    table: { header: ['Date', 'Description', 'Money out', 'Money in'], rows: [] },
    pending: [],
  };
  let layout: Layout | undefined;
  let fragments: string[] = [];
  let summaryContinuation = false;
  function finishRow() {
    if (!fragments.length || !layout) return;
    const source = fragments.join(' ');
    fragments = [];
    const date = source.match(dateAtStart);
    if (!date) {
      report.table.rows.push([source]);
      return;
    }
    const body = source.slice(date[0].length).trim();
    if (summary.test(body)) return;
    const cleaned = body.replace(currencyPattern, '').trim();
    const words = cleaned.split(/\s+/);
    const cells: string[] = [];
    while (words.length && numberCell.test(words[words.length - 1])) cells.unshift(words.pop()!);
    const note = words.join(' ');
    const unresolved = () => {
      report.table.rows.push([source]);
    };
    if (layout.balance && cells.length < 2) return unresolved();
    if (layout.balance) cells.pop();
    if (!cells.length || cells.length > layout.amounts.length) return unresolved();
    const row = [calendarDate(date[0]), note || 'Ledger payment', '', ''];
    const index = report.table.rows.length;
    if (layout.amounts.length === 2 && cells.length === 2) {
      cells.forEach((v, i) => {
        row[layout!.amounts[i] === 'out' ? 2 : 3] = isDash(v) ? '' : v;
      });
    } else {
      const value = cells[0];
      if (isDash(value)) return unresolved();
      const tagged = new RegExp('(?:^|\\s)(' + outgoing + '|' + incoming + ')$', 'i').exec(note);
      let side: Direction | undefined;
      if (layout.type && tagged) {
        side = direction(tagged[1]);
        row[1] = note.slice(0, tagged.index).trim() || 'Ledger payment';
      } else if (
        layout.amounts[0] === 'signed' ||
        (layout.amounts.length === 1 && /^[-+(]/.test(value))
      ) {
        side = /^[-(]/.test(value) ? 'out' : 'in';
      }
      if (side) {
        if (layout.type && /^[-(]/.test(value) && side === 'in') return unresolved();
        row[side === 'out' ? 2 : 3] = value.replace(/^[-+(]|\)$/g, '');
      } else {
        if (!/^\d/.test(value)) return unresolved();
        // Empty PDF cells frequently vanish in extracted text. Keep the amount
        // visible without guessing which side of the printed table held it.
        report.pending.push({ index, amount: value });
      }
    }
    report.table.rows.push(row);
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const header = readHeading(lines, i);
    if (header) {
      finishRow();
      layout = header.layout;
      summaryContinuation = false;
      i += header.count - 1;
      continue;
    }
    if (!layout) continue;
    if (summary.test(line)) {
      finishRow();
      summaryContinuation = true;
      continue;
    }
    if (/^page\s+\d+(?:\s+(?:of|\/)\s*\d+)?$/i.test(line)) {
      finishRow();
      continue;
    }
    if (
      summaryContinuation &&
      line
        .replace(currencyPattern, '')
        .trim()
        .split(/\s+/)
        .every((cell) => numberCell.test(cell))
    )
      continue;
    summaryContinuation = false;
    // A line of text after an amount may be a footer or an unsupported date.
    // Keep it separate so its last amount cannot replace the preceding payment.
    const previous = (fragments[fragments.length - 1] ?? '').replace(dateAtStart, '').trim();
    const previousEndsInAmount = numberCell.test(previous.split(/\s+/).pop() ?? '');
    const numericContinuation = line
      .replace(currencyPattern, '')
      .trim()
      .split(/\s+/)
      .every((cell) => numberCell.test(cell));
    if (dateAtStart.test(line) || (previousEndsInAmount && !numericContinuation)) finishRow();
    fragments.push(line);
  }
  finishRow();
  if (!layout)
    throw Error(
      'No supported transaction table found. Export a detailed ledger with dates and money-in/money-out or amount columns.',
    );
  if (!report.table.rows.some((row) => row.length === 4))
    throw Error(
      'No readable payment rows found. Choose a transaction report with dates and amounts.',
    );
  return report;
}

export function assignDirections(report: AppReport, choices: Record<number, Direction>): Table {
  const rows = report.table.rows.map((row) => [...row]);
  for (const { index, amount } of report.pending) {
    const choice = choices[index];
    if (choice) rows[index][choice === 'out' ? 2 : 3] = amount;
  }
  return { header: report.table.header, rows };
}
