import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Button, Card, Chip, Field, Group, Page } from '../ui';
import { attempt, uid, useLedger } from '../store';
export default function Categories() {
  const { type: initial } = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<'expense' | 'income'>(
    initial === 'income' ? 'income' : 'expense',
  );
  const [id, setId] = useState(''),
    [name, setName] = useState(''),
    { model, edit } = useLedger();
  function clear() {
    setId('');
    setName('');
  }
  function save() {
    attempt(() => {
      const value = name.trim();
      if (!value) throw Error('Enter a category name.');
      edit((m) => {
        if (
          m.categories.some(
            (c) => c.type === type && c.id !== id && c.name.toLowerCase() === value.toLowerCase(),
          )
        )
          throw Error('This category already exists.');
        if (id) {
          const c = m.categories.find((c) => c.id === id);
          if (c) c.name = value;
        } else m.categories.push({ id: uid(), name: value, type });
      });
      clear();
    });
  }
  return (
    <Page title="Categories" backButton>
      <Group title="Type">
        {(['expense', 'income'] as const).map((t) => (
          <Chip
            key={t}
            label={t === 'expense' ? 'Expense' : 'Income'}
            selected={type === t}
            onPress={() => {
              setType(t);
              clear();
            }}
          />
        ))}
      </Group>
      <Group title="Choose a category to rename">
        {model.categories
          .filter((c) => c.type === type)
          .map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              selected={c.id === id}
              onPress={() => {
                setId(c.id);
                setName(c.name);
              }}
            />
          ))}
      </Group>
      <Card>
        <Field label={id ? 'New name' : 'New category name'} value={name} onChangeText={setName} />
        <Button label={id ? 'Rename category' : 'Create category'} onPress={save} />
        {id && <Button label="Create another category" secondary onPress={clear} />}
      </Card>
    </Page>
  );
}
