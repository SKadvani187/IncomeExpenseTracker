export type Kind = 'expense' | 'income' | 'split' | 'repayment';
export type Category = { id: string; name: string; type: 'expense' | 'income' };
export type Named = { id: string; name: string };
export type Account = Named & { bank: boolean };
export type Entry = {
  id: string;
  day: string;
  kind: Kind;
  amount: number;
  account: string;
  category: string;
  note: string;
  friend: string;
  payer: string;
  shares: Record<string, number>;
  received: boolean;
};
export type Mapping = {
  date: number;
  description: number;
  amount: number;
  debit: number;
  credit: number;
};
export type Model = {
  currency: string;
  entries: Entry[];
  friends: Named[];
  accounts: Account[];
  categories: Category[];
  mappings: Record<string, Mapping>;
  matches: Record<string, string>;
};
export const ME = 'self';
export function initial(): Model {
  return {
    currency: '',
    entries: [],
    friends: [],
    mappings: {},
    matches: {},
    accounts: [
      { id: 'cash', name: 'Cash', bank: false },
      { id: 'bank', name: 'Bank', bank: true },
    ],
    categories: [
      ...['Food', 'Transport', 'Shopping', 'Bills', 'Other expense'].map((name) => ({
        id: name,
        name,
        type: 'expense' as const,
      })),
      ...['Salary', 'Freelance', 'Other income'].map((name) => ({
        id: name,
        name,
        type: 'income' as const,
      })),
    ],
  };
}
export function localDay(date = new Date()) {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}
export function validDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && localDay(new Date(day + 'T12:00:00')) === day;
}
export function monthOffset(month: string, offset: number) {
  const date = new Date(month + '-01T12:00:00');
  date.setMonth(date.getMonth() + offset);
  return localDay(date).slice(0, 7);
}
export function monthLabel(month: string, short = false) {
  return new Date(month + '-01T12:00:00').toLocaleDateString(
    undefined,
    short ? { month: 'short' } : { month: 'long', year: 'numeric' },
  );
}
const formats = new Map<string, Intl.NumberFormat>();
function currencyFormat(currency: string) {
  let format = formats.get(currency);
  if (!format) {
    format = new Intl.NumberFormat(undefined, { style: 'currency', currency });
    formats.set(currency, format);
  }
  return format;
}
export function precision(currency: string) {
  return currencyFormat(currency).resolvedOptions().maximumFractionDigits ?? 2;
}
export function minor(text: string, currency: string) {
  const digits = precision(currency);
  if (!/^\d+(\.\d+)?$/.test(text.trim()))
    throw Error('Enter a positive amount using digits and a decimal point.');
  const [whole, fraction = ''] = text.trim().split('.');
  if (fraction.length > digits) throw Error('This currency allows ' + digits + ' decimal places.');
  const value = Number(whole + fraction.padEnd(digits, '0'));
  if (!Number.isSafeInteger(value)) throw Error('This amount is too large.');
  return value;
}
export function decimal(amount: number, currency: string) {
  const digits = precision(currency);
  return (amount / 10 ** digits).toFixed(digits);
}
export function money(amount: number, currency: string) {
  return currencyFormat(currency).format(Number(decimal(amount, currency)));
}
export function equalShares(amount: number, people: string[]) {
  return Object.fromEntries(
    people.map((id, index) => [
      id,
      Math.floor(amount / people.length) + Number(index < amount % people.length),
    ]),
  );
}
export function movement(e: Entry) {
  if (e.kind === 'repayment') return e.received ? e.amount : -e.amount;
  if (e.kind === 'split') return e.payer === ME ? -e.amount : 0;
  return e.kind === 'income' ? e.amount : -e.amount;
}
export function expense(e: Entry) {
  return e.kind === 'split' ? e.shares[ME] : e.kind === 'expense' ? e.amount : 0;
}
export function income(e: Entry) {
  return e.kind === 'income' ? e.amount : 0;
}
export function debt(e: Entry, friend: string) {
  if (e.kind === 'repayment' && e.friend === friend) return e.received ? -e.amount : e.amount;
  if (e.kind !== 'split') return 0;
  if (e.payer === ME) return e.shares[friend] ?? 0;
  return e.payer === friend ? -e.shares[ME] : 0;
}
export function linked(e: Entry, id: string) {
  return e.friend === id || Object.hasOwn(e.shares, id);
}
export function balance(entries: Entry[], friend: string) {
  return entries.reduce((sum, e) => sum + debt(e, friend), 0);
}
export function monthly(entries: Entry[], month: string) {
  const rows = entries.filter((e) => e.day.slice(0, 7) === month);
  return {
    rows,
    income: rows.reduce((s, e) => s + income(e), 0),
    expense: rows.reduce((s, e) => s + expense(e), 0),
  };
}
export function checkEntry(e: Entry, model: Model) {
  if (!validDay(e.day)) throw Error('Enter a real date in YYYY-MM-DD format.');
  if (!Number.isSafeInteger(e.amount) || e.amount <= 0) throw Error('Enter an amount above zero.');
  if (!model.accounts.some((a) => a.id === e.account)) throw Error('Choose an account.');
  if (
    e.kind !== 'repayment' &&
    !model.categories.some(
      (c) => c.id === e.category && c.type === (e.kind === 'income' ? 'income' : 'expense'),
    )
  )
    throw Error('Choose a category.');
  if (e.kind === 'repayment' && !e.friend) throw Error('Choose a friend.');
  if (e.friend && !model.friends.some((f) => f.id === e.friend))
    throw Error('Choose an existing friend.');
  if (e.kind === 'split') {
    const shares = Object.entries(e.shares);
    if (shares.length < 2 || !Object.hasOwn(e.shares, ME) || !Object.hasOwn(e.shares, e.payer))
      throw Error('Include yourself and at least one friend, then choose a payer.');
    if (
      shares.some(
        ([id, v]) =>
          !Number.isSafeInteger(v) ||
          v < 0 ||
          (id !== ME && !model.friends.some((f) => f.id === id)),
      ) ||
      shares.reduce((s, [, v]) => s + v, 0) !== e.amount
    )
      throw Error('All shares must add up to the bill total.');
  }
}
