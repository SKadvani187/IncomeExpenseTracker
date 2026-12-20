import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { asTable } from './statements';

export function csvTable(text: string) {
  const result = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), {
    skipEmptyLines: 'greedy',
    delimitersToGuess: [',', ';', '\t', '|'],
  });
  const error = result.errors.find((e) => e.code !== 'UndetectableDelimiter');
  if (error) throw Error('CSV could not be read: ' + error.message);
  return asTable(result.data);
}
export function workbookTables(bytes: Uint8Array) {
  const book = XLSX.read(bytes, { type: 'array', cellDates: true, UTC: true });
  return book.SheetNames.flatMap((name) => {
    const raw = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], {
      header: 1,
      defval: '',
      raw: true,
      blankrows: false,
      UTC: true,
    });
    if (raw.length < 2) return [];
    const rows = raw.map((row) =>
      Array.from(row, (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''))),
    );
    return [{ name, table: asTable(rows) }];
  });
}
