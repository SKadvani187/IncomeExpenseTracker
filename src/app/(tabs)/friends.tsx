import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, UserPlus } from 'lucide-react-native';
import { balance, money } from '../../core/ledger';
import { attempt, uid, useLedger } from '../../store';
import { AddButton, Button, Card, Field, Page, Txt, row, usePalette } from '../../ui';
export function balanceText(name: string, n: number, currency: string) {
  return n > 0
    ? name + ' owes you ' + money(n, currency)
    : n < 0
      ? 'You owe ' + name + ' ' + money(-n, currency)
      : 'Settled up';
}
export default function Friends() {
  const { model, edit } = useLedger(),
    p = usePalette(),
    [name, setName] = useState('');
  function add() {
    attempt(() => {
      const clean = name.trim();
      if (!clean) throw Error('Enter a name.');
      const id = uid();
      edit((m) => {
        if (m.friends.some((f) => f.name.toLowerCase() === clean.toLowerCase()))
          throw Error('This friend already exists.');
        m.friends.push({ id, name: clean });
      });
      setName('');
      router.push({ pathname: '/friend', params: { id } });
    });
  }
  return (
    <Page title="Friends" footer={<AddButton />}>
      <Card>
        <Field
          label="Friend’s name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Alex"
          returnKeyType="done"
          onSubmitEditing={add}
        />
        <Button secondary label="Add friend" icon={UserPlus} onPress={add} />
      </Card>
      {model.friends.length === 0 && (
        <Txt color={p.muted}>
          Add a friend to split your first bill or keep a record of payments together.
        </Txt>
      )}
      {model.friends.map((f) => (
        <Pressable
          key={f.id}
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/friend', params: { id: f.id } })}
        >
          <Card style={row}>
            <View
              style={{
                borderRadius: 24,
                backgroundColor: p.tint,
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Txt serif size={23} color={p.accent}>
                {f.name.slice(0, 1).toUpperCase()}
              </Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt bold>{f.name}</Txt>
              <Txt size={14} color={p.muted}>
                {balanceText(f.name, balance(model.entries, f.id), model.currency)}
              </Txt>
            </View>
            <ChevronRight size={18} color={p.muted} />
          </Card>
        </Pressable>
      ))}
    </Page>
  );
}
