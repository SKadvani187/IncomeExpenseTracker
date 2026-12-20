import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { FileUp, SlidersHorizontal } from 'lucide-react-native';
import { linked, monthly } from '../../core/ledger';
import { useLedger } from '../../store';
import {
  AddButton,
  Button,
  Card,
  Chip,
  EntryRow,
  Field,
  Group,
  IconButton,
  MonthPicker,
  Page,
  Txt,
  row,
  usePalette,
} from '../../ui';
export default function Transactions() {
  const { drill } = useLocalSearchParams<{ drill?: string }>();
  return <History key={drill || 'all'} />;
}
function History() {
  const { model, month, categoryFilter, setCategoryFilter } = useLedger(),
    p = usePalette();
  const [search, setSearch] = useState(''),
    [type, setType] = useState(''),
    [account, setAccount] = useState(''),
    [friend, setFriend] = useState(''),
    [filters, setFilters] = useState(false);
  const selected = !!(type || categoryFilter || account || friend || search);
  const rows = monthly(model.entries, month)
    .rows.filter(
      (e) =>
        (!type || e.kind === type) &&
        (!categoryFilter || categoryFilter === e.category) &&
        (!account || account === e.account) &&
        (!friend || linked(e, friend)) &&
        [
          e.note,
          e.day,
          model.categories.find((c) => c.id === e.category)?.name,
          model.accounts.find((a) => a.id === e.account)?.name,
          ...model.friends.filter((f) => linked(e, f.id)).map((f) => f.name),
        ]
          .join(' ')
          .toLowerCase()
          .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => b.day.localeCompare(a.day));
  function reset() {
    setType('');
    setAccount('');
    setCategoryFilter('');
    setFriend('');
    setSearch('');
  }
  return (
    <Page title="Transactions" footer={<AddButton />}>
      <MonthPicker />
      <Button
        secondary
        icon={FileUp}
        label="Import statement"
        onPress={() => router.push('/import')}
      />
      <View style={row}>
        <View style={{ flex: 1 }}>
          <Field
            label="Search entries"
            placeholder="Merchant, category, or note"
            value={search}
            onChangeText={setSearch}
          />
        </View>
        <View style={{ alignSelf: 'flex-end' }}>
          <IconButton
            label="Show filters"
            icon={SlidersHorizontal}
            onPress={() => setFilters(!filters)}
          />
        </View>
      </View>
      {filters && (
        <Card>
          {[
            {
              title: 'Type',
              items: [
                { id: 'expense', name: 'Expense' },
                { id: 'income', name: 'Income' },
                { id: 'split', name: 'Shared bill' },
                { id: 'repayment', name: 'Repayment' },
              ],
              value: type,
              set: setType,
            },
            {
              title: 'Category',
              items: model.categories,
              value: categoryFilter,
              set: setCategoryFilter,
            },
            { title: 'Account', items: model.accounts, value: account, set: setAccount },
            { title: 'Friend', items: model.friends, value: friend, set: setFriend },
          ].map((g) => (
            <Group key={g.title} title={g.title}>
              <Chip label="All" selected={!g.value} onPress={() => g.set('')} />
              {g.items.map((item) => (
                <Chip
                  key={item.id}
                  label={item.name}
                  selected={g.value === item.id}
                  onPress={() => g.set(item.id)}
                />
              ))}
            </Group>
          ))}
        </Card>
      )}
      {selected && (
        <Button
          secondary
          label={
            'Clear filters' +
            (categoryFilter
              ? ' · ' + model.categories.find((c) => c.id === categoryFilter)?.name
              : '')
          }
          onPress={reset}
        />
      )}
      {!rows.length ? (
        <Card>
          <Txt serif size={22}>
            {selected ? 'No matching entries' : 'No entries this month'}
          </Txt>
          <Txt color={p.muted}>
            {selected
              ? 'Clear a filter or try another search.'
              : 'Add a transaction or import a statement to start this month’s ledger.'}
          </Txt>
        </Card>
      ) : (
        [...new Set(rows.map((e) => e.day))].map((day) => (
          <View key={day} style={{ gap: 4 }}>
            <Txt bold size={13} color={p.muted}>
              {new Date(day + 'T12:00:00').toLocaleDateString(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              })}
            </Txt>
            {rows
              .filter((e) => e.day === day)
              .map((e) => (
                <EntryRow key={e.id} entry={e} />
              ))}
          </View>
        ))
      )}
    </Page>
  );
}
