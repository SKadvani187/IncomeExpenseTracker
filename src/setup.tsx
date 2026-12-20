import { useState } from 'react';
import { View } from 'react-native';
import { ArrowRight, Wallet } from 'lucide-react-native';
import { Button, Card, Chip, Field, Page, Txt, usePalette, wrap } from './ui';
import { attempt, useLedger } from './store';

export default function Setup() {
  const { edit } = useLedger(),
    p = usePalette();
  const [code, setCode] = useState('INR'),
    [custom, setCustom] = useState(false);
  return (
    <Page
      standalone
      title="Choose your currency"
      footer={
        <Button
          label="Open my ledger"
          icon={ArrowRight}
          onPress={() =>
            attempt(() => {
              const currency = code.trim().toUpperCase();
              if (!/^[A-Z]{3}$/.test(currency)) throw Error('Enter a three-letter currency code.');
              new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(0);
              edit((m) => {
                m.currency = currency;
              });
            })
          }
        />
      }
    >
      <Card style={{ backgroundColor: p.hero, borderColor: p.hero, padding: 24, gap: 20 }}>
        <Wallet size={30} color="#c8e4ac" />
        <Txt color="#d4e7d8">Your opening balance</Txt>
        <Txt color="#f4f9eb" serif size={40}>
          {/^[A-Z]{3}$/.test(code)
            ? new Intl.NumberFormat(undefined, { style: 'currency', currency: code }).format(0)
            : '0'}
        </Txt>
      </Card>
      <Txt color={p.muted}>
        Choose the currency for your accounts, statements, and shared bills.
      </Txt>
      <View style={wrap}>
        {['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'].map((c) => (
          <Chip
            key={c}
            label={c}
            selected={!custom && code === c}
            onPress={() => {
              setCode(c);
              setCustom(false);
            }}
          />
        ))}
        <Chip
          label="Other"
          selected={custom}
          onPress={() => {
            setCustom(true);
            setCode('');
          }}
        />
      </View>
      {custom && (
        <Field
          label="Currency code"
          value={code}
          autoCapitalize="characters"
          maxLength={3}
          placeholder="e.g. CHF"
          onChangeText={(v) => setCode(v.toUpperCase())}
        />
      )}
    </Page>
  );
}
