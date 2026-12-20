import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Landmark, Wallet } from 'lucide-react-native';
import {
  expense,
  localDay,
  money,
  monthLabel,
  monthOffset,
  monthly,
  movement,
} from '../../core/ledger';
import { useLedger } from '../../store';
import { AddButton, Card, MonthPicker, Page, Txt, row, usePalette } from '../../ui';

export default function Dashboard() {
  const { model, month, setMonth, setCategoryFilter } = useLedger(),
    p = usePalette();
  const stats = monthly(model.entries, month),
    format = (v: number) => money(v, model.currency);
  const current = localDay().slice(0, 7),
    end = month > current || month < monthOffset(current, -5) ? month : current;
  const chart = Array.from({ length: 6 }, (_, i) => {
    const m = monthOffset(end, i - 5);
    return { month: m, ...monthly(model.entries, m) };
  });
  const max = Math.max(1, ...chart.flatMap((m) => [m.expense, m.income]));
  const breakdown = model.categories
    .filter((c) => c.type === 'expense')
    .map((c) => ({
      ...c,
      total: stats.rows.reduce((s, e) => s + (e.category === c.id ? expense(e) : 0), 0),
    }))
    .filter((c) => c.total > 0)
    .sort((a, b) => b.total - a.total);
  return (
    <Page title="Monthly overview" footer={<AddButton />}>
      <MonthPicker />
      <Card style={{ backgroundColor: p.hero, borderColor: p.hero, padding: 22, gap: 10 }}>
        <Txt bold color="#d2e8be">
          Net income
        </Txt>
        <Txt serif size={42} color="#f8faee">
          {format(stats.income - stats.expense)}
        </Txt>
        <View
          style={{
            ...row,
            borderTopWidth: 1,
            borderTopColor: '#567463',
            paddingTop: 14,
            marginTop: 5,
          }}
        >
          {[
            { label: 'Income', amount: stats.income, Icon: ArrowDownLeft },
            { label: 'Expenses', amount: stats.expense, Icon: ArrowUpRight },
          ].map(({ label, amount, Icon }) => (
            <View key={label} style={{ flex: 1, gap: 4 }}>
              <View style={row}>
                <Icon size={15} color="#d8e5d4" />
                <Txt size={13} color="#d8e5d4">
                  {label}
                </Txt>
              </View>
              <Txt size={19} bold color="#fff">
                {format(amount)}
              </Txt>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <Txt serif size={23}>
          Six-month income and expenses
        </Txt>
        <View style={row}>
          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: p.accent }} />
          <Txt size={12}>Income</Txt>
          <View
            style={{
              width: 10,
              height: 10,
              borderRadius: 3,
              backgroundColor: p.out,
              marginLeft: 8,
            }}
          />
          <Txt size={12}>Expenses</Txt>
        </View>
        <View style={{ ...row, gap: 3, alignItems: 'flex-end' }}>
          {chart.map((c) => (
            <Pressable
              key={c.month}
              accessibilityRole="button"
              accessibilityLabel={
                monthLabel(c.month) +
                ', income ' +
                format(c.income) +
                ', expenses ' +
                format(c.expense)
              }
              accessibilityState={{ selected: c.month === month }}
              onPress={() => setMonth(c.month)}
              style={{
                flex: 1,
                alignItems: 'center',
                borderRadius: 9,
                paddingVertical: 6,
                backgroundColor: c.month === month ? p.tint : 'transparent',
                gap: 4,
              }}
            >
              <View
                style={{
                  height: 82,
                  flexDirection: 'row',
                  alignItems: 'flex-end',
                  justifyContent: 'center',
                  gap: 3,
                  width: '90%',
                  borderBottomWidth: 1,
                  borderColor: p.line,
                }}
              >
                {[c.income, c.expense].map((v, i) => (
                  <View
                    key={i}
                    style={{
                      height: v ? Math.max(2, (80 * v) / max) : 0,
                      width: '25%',
                      maxWidth: 15,
                      borderTopLeftRadius: 3,
                      borderTopRightRadius: 3,
                      backgroundColor: i ? p.out : p.accent,
                    }}
                  />
                ))}
              </View>
              <Txt size={12} bold={c.month === month}>
                {monthLabel(c.month, true)}
              </Txt>
            </Pressable>
          ))}
        </View>
      </Card>
      <Card>
        <Txt serif size={23}>
          Spending by category
        </Txt>
        {!breakdown.length && (
          <Txt color={p.muted}>Add an expense to see where your money went this month.</Txt>
        )}
        {breakdown.map((c) => (
          <Pressable
            accessibilityRole="button"
            key={c.id}
            onPress={() => {
              setCategoryFilter(c.id);
              router.navigate({ pathname: '/transactions', params: { drill: String(Date.now()) } });
            }}
            style={{ gap: 7, minHeight: 45 }}
          >
            <View style={row}>
              <Txt style={{ flex: 1 }}>{c.name}</Txt>
              <Txt bold>{format(c.total)}</Txt>
              <ChevronRight size={16} color={p.muted} />
            </View>
            <View style={{ height: 5, backgroundColor: p.line, borderRadius: 4 }}>
              <View
                style={{
                  height: 5,
                  borderRadius: 4,
                  width: ((100 * c.total) / stats.expense + '%') as `${number}%`,
                  backgroundColor: p.out,
                }}
              />
            </View>
          </Pressable>
        ))}
      </Card>
      <Card>
        <Txt serif size={23}>
          Account balances
        </Txt>
        {model.accounts.map((a) => {
          const Icon = a.bank ? Landmark : Wallet;
          return (
            <View key={a.id} style={row}>
              <Icon size={18} color={p.accent} />
              <Txt style={{ flex: 1 }}>{a.name}</Txt>
              <Txt bold>
                {format(
                  model.entries.reduce((sum, e) => sum + (e.account === a.id ? movement(e) : 0), 0),
                )}
              </Txt>
            </View>
          );
        })}
      </Card>
    </Page>
  );
}
