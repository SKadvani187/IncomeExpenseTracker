import { useRef, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Trash2 } from 'lucide-react-native';
import {
  ME,
  balance,
  checkEntry,
  decimal,
  equalShares,
  localDay,
  minor,
  money,
  type Entry,
  type Kind,
} from '../core/ledger';
import { attempt, uid, useLedger } from '../store';
import { back, Button, Card, Chip, Field, Group, IconButton, Page, Txt, usePalette } from '../ui';

const kinds: [Kind, string][] = [
  ['expense', 'Expense'],
  ['income', 'Income'],
  ['split', 'Shared bill'],
  ['repayment', 'Repayment'],
];
export default function EntryForm() {
  const params = useLocalSearchParams<{ id?: string; friend?: string; kind?: Kind }>();
  const { model, edit, remove } = useLedger(),
    p = usePalette();
  const original = model.entries.find((e) => e.id === params.id);
  const [entryId] = useState(() => original?.id ?? uid());
  const saved = useRef(false);
  const [kind, setKind] = useState<Kind>(
    original?.kind ?? (kinds.some(([k]) => k === params.kind) ? params.kind! : 'expense'),
  );
  const [friend, setFriend] = useState(original?.friend || params.friend || '');
  const owed = balance(model.entries.filter((e) => e.id !== original?.id), friend),
    currency = model.currency;
  const [amount, setAmount] = useState(
    original
      ? decimal(original.amount, currency)
      : kind === 'repayment' && owed
        ? decimal(Math.abs(owed), currency)
        : '',
  );
  const [received, setReceived] = useState(original?.received ?? owed >= 0);
  const [account, setAccount] = useState(
    original?.account ?? (kind === 'repayment' ? 'bank' : 'cash'),
  );
  const [day, setDay] = useState(original?.day ?? localDay()),
    [note, setNote] = useState(original?.note ?? '');
  const [category, setCategory] = useState(original?.category ?? '');
  const [details, setDetails] = useState(
    !!original || !!params.friend || kind === 'split' || kind === 'repayment',
  );
  const [people, setPeople] = useState<string[]>(
    original?.kind === 'split'
      ? Object.keys(original.shares).filter((k) => k !== ME)
      : friend
        ? [friend]
        : [],
  );
  const [payer, setPayer] = useState(original?.payer || ME),
    [custom, setCustom] = useState(original?.kind === 'split');
  const [shares, setShares] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(original?.shares ?? {}).map(([id, v]) => [id, decimal(v, currency)]),
    ),
  );
  const [newFriend, setNewFriend] = useState(''),
    [creatingFriend, setCreatingFriend] = useState(false);
  const [newAccount, setNewAccount] = useState(''),
    [creatingAccount, setCreatingAccount] = useState(false);
  const names = (id: string) =>
    id === ME ? 'Me' : (model.friends.find((f) => f.id === id)?.name ?? '');
  const type = kind === 'income' ? 'income' : 'expense';
  const recent = [
    ...new Set(model.entries.filter((e) => e.kind !== 'repayment').map((e) => e.category)),
  ];
  const categories = model.categories
    .filter((c) => c.type === type)
    .sort(
      (a, b) =>
        (recent.includes(a.id) ? recent.indexOf(a.id) : Infinity) -
        (recent.includes(b.id) ? recent.indexOf(b.id) : Infinity),
    );
  function switchKind(next: Kind) {
    setKind(next);
    if ((next === 'income') !== (kind === 'income')) setCategory('');
    if (next === 'split' || next === 'repayment') setDetails(true);
  }
  function togglePerson(id: string) {
    setPeople((prev) => (prev.includes(id) ? prev.filter((k) => k !== id) : [...prev, id]));
    if (payer === id) setPayer(ME);
  }
  function addFriend() {
    attempt(() => {
      const name = newFriend.trim();
      if (!name) throw Error('Enter a friend’s name.');
      const existing = model.friends.find((f) => f.name.toLowerCase() === name.toLowerCase()),
        id = existing?.id ?? uid();
      if (!existing)
        edit((m) => {
          m.friends.push({ id, name });
        });
      setFriend(id);
      setPeople((prev) => [...new Set([...prev, id])]);
      setCreatingFriend(false);
      setNewFriend('');
    });
  }
  function addAccount() {
    attempt(() => {
      const name = newAccount.trim();
      if (!name) throw Error('Enter an account name.');
      const existing = model.accounts.find((a) => a.name.toLowerCase() === name.toLowerCase()),
        id = existing?.id ?? uid();
      if (!existing)
        edit((m) => {
          m.accounts.push({ id, name, bank: true });
        });
      setAccount(id);
      setNewAccount('');
      setCreatingAccount(false);
    });
  }
  function save() {
    if (saved.current) return;
    attempt(() => {
      const total = minor(amount, currency),
        participants = [ME, ...people];
      const parts =
        kind !== 'split'
          ? {}
          : custom
            ? Object.fromEntries(participants.map((id) => [id, minor(shares[id] || '0', currency)]))
            : equalShares(total, participants);
      const e: Entry = {
        id: entryId,
        kind,
        day,
        amount: total,
        account,
        category: kind === 'repayment' ? '' : category,
        note: note.trim(),
        friend: kind === 'split' ? '' : friend,
        payer: kind === 'split' ? payer : '',
        shares: parts,
        received: kind === 'repayment' && received,
      };
      edit((m) => {
        checkEntry(e, m);
        m.entries = [e, ...m.entries.filter((old) => old.id !== e.id)];
      });
      saved.current = true;
      back();
    });
  }
  const selectedPeople = [ME, ...people];
  let equalPreview: Record<string, number> = {};
  try {
    equalPreview = equalShares(minor(amount, currency), selectedPeople);
  } catch {
    /* Show shares when the amount is complete. */
  }
  return (
    <Page
      backButton
      title={original ? 'Edit transaction' : 'Add transaction'}
      action={
        original ? (
          <IconButton
            label="Delete transaction"
            icon={Trash2}
            onPress={() =>
              Alert.alert(
                'Delete transaction?',
                'You can undo this from the dashboard, transactions, or friends screen.',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () =>
                      attempt(() => {
                        remove(original.id);
                        back();
                      }),
                  },
                ],
              )
            }
          />
        ) : undefined
      }
      footer={
        <Button
          icon={Check}
          label={original ? 'Save changes' : 'Save transaction'}
          onPress={save}
        />
      }
    >
      <Group title="Transaction type">
        {kinds.map(([value, label]) => (
          <Chip
            key={value}
            label={label}
            selected={kind === value}
            onPress={() => switchKind(value)}
          />
        ))}
      </Group>
      <Card style={{ backgroundColor: p.tint, borderColor: p.tint }}>
        <Txt bold color={p.accent}>
          {kind === 'split' ? 'Bill total' : 'Amount'} · {currency}
        </Txt>
        <TextInput
          accessibilityLabel="Amount"
          keyboardType="decimal-pad"
          autoFocus={!original}
          value={amount}
          onChangeText={setAmount}
          placeholder="0"
          placeholderTextColor={p.muted}
          style={{ color: p.ink, fontSize: 40, fontFamily: 'Serif', paddingVertical: 3 }}
        />
      </Card>
      {kind !== 'repayment' && (
        <>
          <Group title="Category">
            {categories.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={category === c.id}
                onPress={() => setCategory(c.id)}
              />
            ))}
          </Group>
          <Button
            secondary
            label="Manage categories"
            onPress={() => router.push({ pathname: '/categories', params: { type } })}
          />
        </>
      )}
      {kind === 'split' && (
        <>
          <Group title="Split with">
            {model.friends.map((f) => (
              <Chip
                key={f.id}
                label={f.name}
                selected={people.includes(f.id)}
                onPress={() => togglePerson(f.id)}
              />
            ))}
            <Chip label="+ Friend" onPress={() => setCreatingFriend(!creatingFriend)} />
          </Group>
          <Group title="Who paid?">
            {selectedPeople.map((id) => (
              <Chip
                key={id}
                label={names(id)}
                selected={payer === id}
                onPress={() => setPayer(id)}
              />
            ))}
          </Group>
          <Group title="Shares">
            <Chip label="Equal" selected={!custom} onPress={() => setCustom(false)} />
            <Chip
              label="Custom"
              selected={custom}
              onPress={() => {
                if (!custom)
                  setShares(
                    Object.fromEntries(
                      selectedPeople.map((id) => [id, decimal(equalPreview[id] ?? 0, currency)]),
                    ),
                  );
                setCustom(true);
              }}
            />
          </Group>
          {selectedPeople.map((id) =>
            custom ? (
              <Field
                key={id}
                label={names(id) + ' · share'}
                keyboardType="decimal-pad"
                value={shares[id] ?? ''}
                onChangeText={(v) => setShares({ ...shares, [id]: v })}
              />
            ) : (
              <Txt key={id}>
                {names(id)} · {money(equalPreview[id] ?? 0, currency)}
              </Txt>
            ),
          )}
        </>
      )}
      {kind === 'repayment' && (
        <Group title="Payment direction">
          <Chip label="I received money" selected={received} onPress={() => setReceived(true)} />
          <Chip label="I paid money" selected={!received} onPress={() => setReceived(false)} />
        </Group>
      )}
      {!details && (
        <Button
          secondary
          label={
            'Details · ' + day + ' · ' + (model.accounts.find((a) => a.id === account)?.name ?? '')
          }
          onPress={() => setDetails(true)}
        />
      )}
      {details && (
        <>
          <Field
            label="Date (YYYY-MM-DD)"
            autoCapitalize="none"
            value={day}
            onChangeText={setDay}
          />
          {(kind !== 'split' || payer === ME) && (
            <Group title="Account">
              {model.accounts.map((a) => (
                <Chip
                  key={a.id}
                  label={a.name}
                  selected={account === a.id}
                  onPress={() => setAccount(a.id)}
                />
              ))}
              <Chip label="+ Bank account" onPress={() => setCreatingAccount(!creatingAccount)} />
            </Group>
          )}
          {creatingAccount && (
            <Card>
              <Field label="Bank account name" value={newAccount} onChangeText={setNewAccount} />
              <Button secondary label="Add account" onPress={addAccount} />
            </Card>
          )}
          <Field
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="What was it for?"
          />
          {kind !== 'split' && (
            <Group title={kind === 'repayment' ? 'Friend' : 'Link a friend (optional)'}>
              {kind !== 'repayment' && (
                <Chip label="None" selected={!friend} onPress={() => setFriend('')} />
              )}
              {model.friends.map((f) => (
                <Chip
                  key={f.id}
                  label={f.name}
                  selected={friend === f.id}
                  onPress={() => setFriend(f.id)}
                />
              ))}
              <Chip label="+ Friend" onPress={() => setCreatingFriend(!creatingFriend)} />
            </Group>
          )}
          {kind === 'repayment' && friend && owed !== 0 && (
            <Button
              secondary
              label={'Settle full balance · ' + money(Math.abs(owed), currency)}
              onPress={() => {
                setAmount(decimal(Math.abs(owed), currency));
                setReceived(owed > 0);
              }}
            />
          )}
        </>
      )}
      {creatingFriend && (
        <View style={{ gap: 8 }}>
          <Field label="Friend’s name" value={newFriend} onChangeText={setNewFriend} />
          <Button secondary label="Add friend" onPress={addFriend} />
        </View>
      )}
    </Page>
  );
}
