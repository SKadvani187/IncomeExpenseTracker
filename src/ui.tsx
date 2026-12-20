import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useColorScheme,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Receipt,
  Split,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { expense, money, monthLabel, monthOffset, type Entry } from './core/ledger';
import { useLedger } from './store';

const light = {
  bg: '#f6f5ef',
  paper: '#fffefa',
  ink: '#202d28',
  muted: '#596960',
  line: '#d6dcd2',
  accent: '#146444',
  tint: '#dfecdf',
  out: '#9b492e',
  warm: '#f7e6d9',
  hero: '#163e32',
};
const dark = {
  bg: '#142019',
  paper: '#1c2b23',
  ink: '#f2f4e9',
  muted: '#adc0b1',
  line: '#3c4c40',
  accent: '#a7dfaa',
  tint: '#294333',
  out: '#ffb290',
  warm: '#48342a',
  hero: '#214a3c',
};
export function usePalette() {
  return useColorScheme() === 'dark' ? dark : light;
}
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 10 };
export const wrap: ViewStyle = { ...row, flexWrap: 'wrap', gap: 7 };
export function Txt({
  children,
  size = 15,
  bold,
  serif,
  color,
  style,
}: React.PropsWithChildren<{
  size?: number;
  bold?: boolean;
  serif?: boolean;
  color?: string;
  style?: TextStyle;
}>) {
  const p = usePalette();
  return (
    <Text
      style={[
        {
          fontFamily: serif ? 'Serif' : bold ? 'Bold' : 'Sans',
          color: color ?? p.ink,
          fontSize: size,
          fontVariant: ['tabular-nums'],
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Button({
  label,
  onPress,
  secondary,
  icon: Icon,
  disabled,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  const p = usePalette(),
    fg = secondary ? p.accent : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          ...row,
          alignSelf: 'stretch',
          justifyContent: 'center',
          borderRadius: 14,
          paddingHorizontal: 16,
          minHeight: 48,
          backgroundColor: secondary ? p.tint : '#216246',
          opacity: disabled || pressed ? 0.6 : 1,
        },
      ]}
    >
      {Icon && <Icon size={19} color={fg} />}
      <Txt bold color={fg}>
        {label}
      </Txt>
    </Pressable>
  );
}
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={{
        borderRadius: 12,
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 13,
        borderWidth: 1,
        borderColor: selected ? p.accent : p.line,
        backgroundColor: selected ? p.tint : p.paper,
      }}
    >
      <Txt size={14} bold={selected} color={selected ? p.accent : p.ink}>
        {label}
      </Txt>
    </Pressable>
  );
}
export function IconButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  const p = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: p.paper,
        borderWidth: 1,
        borderColor: p.line,
      }}
    >
      <Icon size={20} color={p.ink} />
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const p = usePalette();
  return (
    <View style={{ gap: 6 }}>
      <Txt bold size={14}>
        {label}
      </Txt>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={p.muted}
        selectionColor={p.accent}
        style={[
          {
            minHeight: 48,
            paddingHorizontal: 14,
            paddingVertical: 8,
            borderWidth: 1,
            borderRadius: 12,
            borderColor: p.line,
            backgroundColor: p.paper,
            color: p.ink,
            fontFamily: 'Sans',
            fontSize: 16,
          },
          props.style,
        ]}
      />
    </View>
  );
}
export function Group({ title, children }: React.PropsWithChildren<{ title: string }>) {
  return (
    <View style={{ gap: 8 }}>
      <Txt bold size={14}>
        {title}
      </Txt>
      <View style={wrap}>{children}</View>
    </View>
  );
}
export function Card({ children, style }: React.PropsWithChildren<{ style?: ViewStyle }>) {
  const p = usePalette();
  return (
    <View
      style={[
        {
          borderWidth: 1,
          borderColor: p.line,
          backgroundColor: p.paper,
          borderRadius: 20,
          padding: 17,
          gap: 12,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
export function back() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
export function Page({
  title,
  children,
  footer,
  backButton,
  standalone,
  action,
}: React.PropsWithChildren<{
  title: string;
  footer?: React.ReactNode;
  backButton?: boolean;
  standalone?: boolean;
  action?: React.ReactNode;
}>) {
  const p = usePalette(),
    ledger = useLedger();
  return (
    <SafeAreaView
      edges={backButton || standalone ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: p.bg }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            width: '100%',
            maxWidth: 740,
            alignSelf: 'center',
            paddingHorizontal: 20,
            paddingTop: 13,
            paddingBottom: 20,
            gap: 16,
          }}
        >
          <View style={{ ...row, justifyContent: 'space-between' }}>
            {backButton ? (
              <IconButton icon={ArrowLeft} label="Go back" onPress={back} />
            ) : (
              <View style={row}>
                <View style={{ padding: 8, borderRadius: 10, backgroundColor: '#23583d' }}>
                  <BookOpen size={18} color="#e4f4c5" />
                </View>
                <Txt serif size={23}>
                  Daybook
                </Txt>
              </View>
            )}
            {action}
          </View>
          <Txt size={36} serif style={{ letterSpacing: -1.4 }}>
            {title}
          </Txt>
          {children}
        </ScrollView>
        {ledger.undoLabel && !backButton ? (
          <View
            style={{ ...row, backgroundColor: p.tint, paddingHorizontal: 20, paddingVertical: 4 }}
          >
            <Txt style={{ flex: 1 }}>{ledger.undoLabel}</Txt>
            <Chip label="Undo" onPress={ledger.undo} />
            <IconButton label="Dismiss" icon={ChevronRight} onPress={ledger.dismissUndo} />
          </View>
        ) : null}
        {footer && (
          <View
            style={{
              paddingHorizontal: 20,
              paddingVertical: 8,
              backgroundColor: p.bg,
              width: '100%',
              maxWidth: 740,
              alignSelf: 'center',
            }}
          >
            {footer}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export function AddButton() {
  return <Button label="Add transaction" icon={Plus} onPress={() => router.push('/entry')} />;
}
export function MonthPicker() {
  const { month, setMonth } = useLedger(),
    [expanded, setExpanded] = useState(false),
    [year, setYear] = useState(Number(month.slice(0, 4)));
  const p = usePalette();
  return (
    <View style={{ gap: 8 }}>
      <View style={row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setYear(Number(month.slice(0, 4)));
            setExpanded(!expanded);
          }}
          style={{ ...row, flex: 1, minHeight: 44 }}
        >
          <CalendarDays color={p.accent} size={18} />
          <Txt bold>{monthLabel(month)}</Txt>
        </Pressable>
        <IconButton
          icon={ChevronLeft}
          label="Previous month"
          onPress={() => setMonth(monthOffset(month, -1))}
        />
        <IconButton
          icon={ChevronRight}
          label="Next month"
          onPress={() => setMonth(monthOffset(month, 1))}
        />
      </View>
      {expanded && (
        <Card>
          <View style={{ ...row, justifyContent: 'space-between' }}>
            <IconButton
              label="Previous year"
              icon={ChevronLeft}
              onPress={() => setYear(year - 1)}
            />
            <Txt bold>{year}</Txt>
            <IconButton label="Next year" icon={ChevronRight} onPress={() => setYear(year + 1)} />
          </View>
          <View style={wrap}>
            {Array.from({ length: 12 }, (_, i) => year + '-' + String(i + 1).padStart(2, '0')).map(
              (m) => (
                <Chip
                  key={m}
                  label={monthLabel(m, true)}
                  selected={m === month}
                  onPress={() => {
                    setMonth(m);
                    setExpanded(false);
                  }}
                />
              ),
            )}
          </View>
        </Card>
      )}
    </View>
  );
}
export function EntryRow({ entry }: { entry: Entry }) {
  const { model } = useLedger(),
    p = usePalette();
  const cat = model.categories.find((c) => c.id === entry.category)?.name;
  const account = model.accounts.find((a) => a.id === entry.account)?.name;
  const title = entry.note || (entry.kind === 'repayment' ? 'Repayment' : cat || 'Transaction');
  const type = {
    income: 'Income',
    expense: 'Expense',
    split: 'Shared bill',
    repayment: entry.received ? 'Repayment received' : 'Repayment paid',
  }[entry.kind];
  const Icon =
    { income: ArrowDownLeft, expense: ArrowUpRight, split: Split, repayment: Users }[entry.kind] ??
    Receipt;
  const positive = entry.kind === 'income' || (entry.kind === 'repayment' && entry.received);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/entry', params: { id: entry.id } })}
      style={{ ...row, paddingVertical: 11, borderBottomWidth: 1, borderColor: p.line }}
    >
      <View style={{ padding: 9, borderRadius: 12, backgroundColor: positive ? p.tint : p.warm }}>
        <Icon size={17} color={positive ? p.accent : p.out} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt bold>{title}</Txt>
        <Txt size={12} color={p.muted}>
          {type} · {entry.kind === 'split' ? 'Your share' : account}
        </Txt>
      </View>
      <Txt bold color={positive ? p.accent : p.ink}>
        {positive ? '+' : '−'}
        {money(entry.kind === 'split' ? expense(entry) : entry.amount, model.currency)}
      </Txt>
    </Pressable>
  );
}
