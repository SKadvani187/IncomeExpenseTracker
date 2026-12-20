import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import * as Picker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { requireOptionalNativeModule } from 'expo';
import { FileUp } from 'lucide-react-native';
import { money, type Mapping } from '../core/ledger';
import {
  confirmRows,
  detect,
  fields,
  mappingOK,
  pdfTable,
  preview,
  type DateOrder,
  type Review,
  type Table,
} from '../core/statements';
import { csvTable, workbookTables } from '../core/readers';
import { appPdfReport, assignDirections, type AppReport } from '../core/appPdf';
import { attempt, uid, useLedger } from '../store';
import { back, Button, Card, Chip, Field, Group, Page, Txt, usePalette } from '../ui';

type Sheet = { name: string; table: Table; report?: AppReport };
const pageSize = 12;
export default function ImportStatement() {
  const { model, edit } = useLedger(),
    p = usePalette();
  const [source, setSource] = useState<'bank' | 'app'>('bank');
  const [directions, setDirections] = useState<Record<number, 'in' | 'out'>>({});
  const [account, setAccount] = useState(model.accounts.find((a) => a.bank)!.id),
    [newAccount, setNewAccount] = useState(''),
    [adding, setAdding] = useState(false);
  const [sheets, setSheets] = useState<Sheet[]>([]),
    [sheetIndex, setSheetIndex] = useState(0),
    [filename, setFilename] = useState('');
  const table = sheets[sheetIndex]?.table;
  const report = sheets[sheetIndex]?.report;
  const [map, setMap] = useState<Mapping>(detect([])),
    [order, setOrder] = useState<DateOrder>('ask'),
    [mappingOpen, setMappingOpen] = useState(false);
  const [rows, setRows] = useState<Review[] | null>(null),
    [page, setPage] = useState(0),
    [expanded, setExpanded] = useState('');
  const [busy, setBusy] = useState(false),
    lock = useRef(false);
  const [done, setDone] = useState<ReturnType<typeof confirmRows> | null>(null);
  const signature = (t: Table, a: string) => JSON.stringify([a, t.header]);
  function applySheet(s: Sheet[], i: number, a: string) {
    const t = s[i].table,
      m = s[i].report ? detect(t.header) : (model.mappings[signature(t, a)] ?? detect(t.header));
    setSheetIndex(i);
    setMap(m);
    setOrder('ask');
    setMappingOpen(!mappingOK(m));
    setRows(null);
    setPage(0);
    setExpanded('');
  }
  function changeSource(next: 'bank' | 'app') {
    if (next === source || lock.current) return;
    setSource(next);
    setAccount(next === 'app' ? 'cash' : model.accounts.find((a) => a.bank)!.id);
    setSheets([]);
    setFilename('');
    setRows(null);
    setAdding(false);
    setDirections({});
  }
  async function choose() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await Picker.getDocumentAsync({
        type: source === 'app' ? 'application/pdf' : '*/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const asset = result.assets[0],
        ext = asset.name.split('.').pop()?.toLowerCase(),
        file = new File(asset.uri);
      let next: Sheet[];
      if (source === 'app' && ext !== 'pdf')
        throw Error('Choose a PDF exported by your ledger app.');
      if (ext === 'csv') next = [{ name: asset.name, table: csvTable(await file.text()) }];
      else if (ext === 'xlsx') next = workbookTables(await file.bytes());
      else if (ext === 'pdf') {
        const module = requireOptionalNativeModule<{ extract(uri: string): Promise<string> }>(
          'StatementText',
        );
        if (!module)
          throw Error(
            'PDF import needs the Daybook native build. You can import a CSV or Excel file here.',
          );
        const text = await module.extract(asset.uri);
        if (!text.trim())
          throw Error(
            'This PDF has no selectable text. Export a text-based report from the source app.',
          );
        if (source === 'app') {
          const report = appPdfReport(text, model.currency);
          next = [{ name: asset.name, table: report.table, report }];
        } else next = [{ name: asset.name, table: pdfTable(text) }];
      } else throw Error('Choose a CSV, XLSX, or text-based PDF statement.');
      if (!next.length) throw Error('No worksheet contains a header and transactions.');
      setFilename(asset.name);
      setDirections({});
      setSheets(next);
      applySheet(next, 0, account);
      setDone(null);
    } catch (err) {
      Alert.alert('Could not read statement', (err as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function review() {
    if (!table) return;
    const selected = report ? assignDirections(report, directions) : table;
    const next = preview(selected, map, order, model, account, uid);
    for (const item of report?.pending ?? []) {
      if (!directions[item.index])
        next[item.index].error =
          'Choose a direction for ' +
          item.amount +
          ' in the report settings, or leave this row out.';
    }
    setRows(next);
    setPage(0);
    setExpanded('');
  }
  function update(index: number, patch: Partial<Review>) {
    setRows((old) => old?.map((r, i) => (i === index ? { ...r, ...patch } : r)) ?? null);
  }
  function confirm() {
    if (!rows || !table || lock.current) return;
    lock.current = true;
    attempt(() => {
      let counts!: ReturnType<typeof confirmRows>;
      edit((m) => {
        counts = confirmRows(m, rows);
        if (!report) m.mappings[signature(table, account)] = map;
      });
      setDone(counts);
      setRows(null);
    });
    lock.current = false;
  }
  function createBank() {
    attempt(() => {
      const name = newAccount.trim();
      if (!name) throw Error('Enter a bank account name.');
      if (model.accounts.some((a) => a.name.toLowerCase() === name.toLowerCase()))
        throw Error('That account already exists.');
      const id = uid();
      edit((m) => {
        m.accounts.push({ id, name, bank: true });
      });
      setAccount(id);
      setAdding(false);
      setNewAccount('');
      if (table) applySheet(sheets, sheetIndex, id);
    });
  }
  if (done)
    return (
      <Page
        backButton
        title="Import complete"
        footer={<Button label="Back to transactions" onPress={back} />}
      >
        <Card>
          <Txt bold>{filename}</Txt>
          <Txt>Imported · {done.imported}</Txt>
          <Txt>Skipped or matched · {done.skipped}</Txt>
          <Txt>Unresolved · {done.unresolved}</Txt>
        </Card>
        {done.unresolved > 0 && (
          <Txt color={p.muted}>
            Unresolved rows were left out. Correct the source or date format and import again.
          </Txt>
        )}
      </Page>
    );
  const totals = rows
    ? {
        added: rows.filter((r) => r.action === 'add' && !r.error).length,
        matched: rows.filter((r) => r.action === 'match').length,
      }
    : null;
  return (
    <Page
      backButton
      title={rows ? 'Review entries' : 'Import statement'}
      footer={
        rows ? (
          <Button
            label={'Confirm · ' + totals!.added + ' new, ' + totals!.matched + ' matches'}
            onPress={confirm}
          />
        ) : table ? (
          <Button label="Preview entries" disabled={!mappingOK(map)} onPress={review} />
        ) : undefined
      }
    >
      {!rows && (
        <>
          <Group title="Import from">
            <Chip
              label="Bank statement"
              selected={source === 'bank'}
              onPress={() => changeSource('bank')}
            />
            <Chip
              label="Khatabook / other app PDF"
              selected={source === 'app'}
              onPress={() => changeSource('app')}
            />
          </Group>
          <Group title={source === 'app' ? 'Record payments in' : 'Bank account'}>
            {model.accounts
              .filter((a) => source === 'app' || a.bank)
              .map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  selected={a.id === account}
                  onPress={() => {
                    setAccount(a.id);
                    if (table) applySheet(sheets, sheetIndex, a.id);
                  }}
                />
              ))}
            <Chip label="+ Account" onPress={() => setAdding(!adding)} />
          </Group>
          {adding && (
            <Card>
              <Field label="Bank account name" value={newAccount} onChangeText={setNewAccount} />
              <Button label="Add account" secondary onPress={createBank} />
            </Card>
          )}
          <Card>
            <Txt serif size={22}>
              {filename || 'Choose a statement'}
            </Txt>
            <Txt color={p.muted}>
              {source === 'app'
                ? 'Choose a detailed ledger PDF with selectable text. Include payments you want recorded as income or expenses. Exclude credit sales, loans, and unpaid dues.'
                : 'CSV, Excel (.xlsx), or a PDF with selectable text. Your file is processed on this device.'}
            </Txt>
            <Button
              secondary
              icon={FileUp}
              label={
                busy
                  ? 'Reading…'
                  : filename
                    ? 'Choose another file'
                    : source === 'app'
                      ? 'Choose app PDF'
                      : 'Choose file'
              }
              disabled={busy}
              onPress={choose}
            />
          </Card>
          {sheets.length > 1 && (
            <Group title="Worksheet">
              {sheets.map((s, i) => (
                <Chip
                  key={s.name}
                  label={s.name}
                  selected={i === sheetIndex}
                  onPress={() => applySheet(sheets, i, account)}
                />
              ))}
            </Group>
          )}
          {table && (
            <>
              <Card>
                <Txt bold>Sample rows</Txt>
                <Txt size={13} color={p.muted}>
                  {table.header.join(' · ')}
                </Txt>
                {table.rows.slice(0, 3).map((r, i) => (
                  <Txt size={14} key={i}>
                    {r.join(' · ')}
                  </Txt>
                ))}
              </Card>
              {!!report?.pending.length && (
                <Txt color={p.muted}>
                  These amounts have no clear payment direction in the extracted text. Choose money
                  out or money in for the payments you want to include.
                </Txt>
              )}
              {report?.pending.map(({ index, amount }) => (
                <Group
                  key={index}
                  title={table.rows[index][0] + ' · ' + table.rows[index][1] + ' · ' + amount}
                >
                  <Chip
                    label="Money out"
                    selected={directions[index] === 'out'}
                    onPress={() => setDirections((old) => ({ ...old, [index]: 'out' }))}
                  />
                  <Chip
                    label="Money in"
                    selected={directions[index] === 'in'}
                    onPress={() => setDirections((old) => ({ ...old, [index]: 'in' }))}
                  />
                </Group>
              ))}
              {!report && (
                <Button
                  secondary
                  label={mappingOpen ? 'Hide column mapping' : 'Review column mapping'}
                  onPress={() => setMappingOpen(!mappingOpen)}
                />
              )}
              {mappingOpen && (
                <Card>
                  {fields.map((f) => (
                    <Group key={f} title={f[0].toUpperCase() + f.slice(1)}>
                      <Chip
                        label="Unused"
                        selected={map[f] === -1}
                        onPress={() => setMap({ ...map, [f]: -1 })}
                      />
                      {table.header.map((h, i) => (
                        <Chip
                          key={i}
                          label={h || 'Column ' + (i + 1)}
                          selected={map[f] === i}
                          onPress={() =>
                            setMap({
                              ...map,
                              ...(f === 'amount'
                                ? { debit: -1, credit: -1 }
                                : f === 'debit' || f === 'credit'
                                  ? { amount: -1 }
                                  : {}),
                              [f]: i,
                            })
                          }
                        />
                      ))}
                    </Group>
                  ))}
                </Card>
              )}
              <Group title="Date order">
                {(
                  [
                    ['ask', 'Detect unambiguous dates'],
                    ['DMY', 'Day / month'],
                    ['MDY', 'Month / day'],
                  ] as const
                ).map(([value, label]) => (
                  <Chip
                    key={value}
                    label={label}
                    selected={order === value}
                    onPress={() => setOrder(value)}
                  />
                ))}
              </Group>
            </>
          )}
        </>
      )}
      {rows && (
        <>
          <Txt color={p.muted}>
            {filename} · {model.accounts.find((a) => a.id === account)?.name} · {rows.length} rows
          </Txt>
          <Button
            secondary
            label={report ? 'Change report settings' : 'Change mapping or date order'}
            onPress={() => setRows(null)}
          />
          {rows.slice(page * pageSize, (page + 1) * pageSize).map((r, offset) => {
            const i = page * pageSize + offset,
              e = r.entry;
            if (!e)
              return (
                <Card key={r.key}>
                  <Txt bold>Row {i + 1} · Unresolved</Txt>
                  <Txt>{r.raw.join(' · ')}</Txt>
                  <Txt color={p.out}>{r.error}</Txt>
                </Card>
              );
            const category = model.categories.find((c) => c.id === e.category)?.name;
            return (
              <Card key={r.key}>
                <Txt bold>{e.note}</Txt>
                <Txt>
                  {e.day} · {e.kind === 'expense' ? 'Expense' : 'Income'} ·{' '}
                  {money(e.amount, model.currency)}
                </Txt>
                <Group title="Review decision">
                  <Chip
                    label="Add separately"
                    selected={r.action === 'add'}
                    onPress={() => update(i, { action: 'add' })}
                  />
                  {r.candidates.length > 0 && (
                    <Chip
                      label="Match existing"
                      selected={r.action === 'match'}
                      onPress={() =>
                        update(i, { action: 'match', target: r.target || r.candidates[0] })
                      }
                    />
                  )}
                  <Chip
                    label="Exclude"
                    selected={r.action === 'skip'}
                    onPress={() => update(i, { action: 'skip' })}
                  />
                </Group>
                {r.action === 'match' && (
                  <Group title="Existing transaction">
                    {r.candidates.map((id) => {
                      const match = model.entries.find((x) => x.id === id)!;
                      return (
                        <Chip
                          key={id}
                          label={
                            (match.note || match.category || 'Repayment') +
                            ' · ' +
                            match.kind +
                            ' · ' +
                            match.day
                          }
                          selected={id === r.target}
                          onPress={() => update(i, { target: id })}
                        />
                      );
                    })}
                  </Group>
                )}
                {r.action === 'add' && (
                  <>
                    <Chip
                      label={'Category · ' + category}
                      onPress={() => setExpanded(expanded === r.key ? '' : r.key)}
                    />
                    {expanded === r.key && (
                      <Group title="Choose category">
                        {model.categories
                          .filter((c) => c.type === e.kind)
                          .map((c) => (
                            <Chip
                              key={c.id}
                              label={c.name}
                              selected={e.category === c.id}
                              onPress={() => {
                                update(i, { entry: { ...e, category: c.id } });
                                setExpanded('');
                              }}
                            />
                          ))}
                      </Group>
                    )}
                  </>
                )}
              </Card>
            );
          })}
          {rows.length > pageSize && (
            <View style={{ gap: 8 }}>
              <Txt>
                Page {page + 1} of {Math.ceil(rows.length / pageSize)}
              </Txt>
              <Button
                secondary
                label="Previous page"
                disabled={page === 0}
                onPress={() => setPage(page - 1)}
              />
              <Button
                secondary
                label="Next page"
                disabled={(page + 1) * pageSize >= rows.length}
                onPress={() => setPage(page + 1)}
              />
            </View>
          )}
        </>
      )}
    </Page>
  );
}
