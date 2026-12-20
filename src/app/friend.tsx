import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { balance, debt, linked, money } from '../core/ledger';
import { useLedger } from '../store';
import { Button, Card, EntryRow, Page, Txt, usePalette } from '../ui';
import { balanceText } from './(tabs)/friends';
export default function FriendLedger() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    { model } = useLedger(),
    p = usePalette();
  const friend = model.friends.find((f) => f.id === id);
  if (!friend) return <Page backButton title="Friend unavailable" />;
  const owed = balance(model.entries, id),
    rows = model.entries.filter((e) => linked(e, id)).sort((a, b) => b.day.localeCompare(a.day));
  function add(kind: string) {
    router.push({ pathname: '/entry', params: { friend: id, kind } });
  }
  return (
    <Page
      backButton
      title={friend.name}
      footer={<Button label="Add linked transaction" onPress={() => add('expense')} />}
    >
      <Card style={{ backgroundColor: p.hero, borderColor: p.hero }}>
        <Txt color="#d2e8be">Friend balance</Txt>
        <Txt serif size={28} color="#f4faef">
          {balanceText(friend.name, owed, model.currency)}
        </Txt>
      </Card>
      <Button secondary label="Split a bill" onPress={() => add('split')} />
      {owed !== 0 && <Button secondary label="Record repayment" onPress={() => add('repayment')} />}
      <Txt serif size={23}>
        Shared history
      </Txt>
      {rows.length === 0 && (
        <Txt color={p.muted}>Split a bill or add a linked transaction to start this ledger.</Txt>
      )}
      {rows.map((e) => (
        <View key={e.id}>
          <Txt size={12} color={p.muted}>
            {e.day} ·{' '}
            {debt(e, id) === 0
              ? 'No balance change'
              : 'Balance change ' + money(debt(e, id), model.currency)}
          </Txt>
          <EntryRow entry={e} />
        </View>
      ))}
    </Page>
  );
}
