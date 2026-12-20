import React, { createContext, useContext, useRef, useState } from 'react';
import { openDatabaseSync } from 'expo-sqlite';
import { randomUUID } from 'expo-crypto';
import { Alert } from 'react-native';
import { localDay, type Model } from './core/ledger';
import { openLedger, updateLedger } from './core/storage';

export const uid = randomUUID;
export function attempt(fn: () => void) {
  try {
    fn();
  } catch (error) {
    Alert.alert('Check the details', (error as Error).message);
  }
}
function useModel() {
  const [db] = useState(() => openDatabaseSync('daybook.sqlite'));
  const [model, setModel] = useState(() => openLedger(db));
  const [month, setMonth] = useState(localDay().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('');
  const [undoLabel, setUndoLabel] = useState('');
  const undoAction = useRef<null | (() => void)>(null);
  function edit(fn: (draft: Model) => void) {
    setModel(updateLedger(db, fn));
  }
  function remove(id: string) {
    const entry = model.entries.find((e) => e.id === id);
    if (!entry) return;
    const keys = Object.keys(model.matches).filter((k) => model.matches[k] === id);
    edit((draft) => {
      draft.entries = draft.entries.filter((e) => e.id !== id);
      keys.forEach((k) => delete draft.matches[k]);
    });
    undoAction.current = () =>
      edit((draft) => {
        draft.entries.unshift(entry);
        keys.forEach((k) => {
          if (!draft.matches[k]) draft.matches[k] = id;
        });
      });
    setUndoLabel('Transaction deleted');
  }
  function undo() {
    undoAction.current?.();
    undoAction.current = null;
    setUndoLabel('');
  }
  return {
    model,
    edit,
    month,
    setMonth,
    categoryFilter,
    setCategoryFilter,
    remove,
    undoLabel,
    undo,
    dismissUndo: () => setUndoLabel(''),
  };
}
const Context = createContext<ReturnType<typeof useModel> | null>(null);
export function LedgerProvider({ children }: React.PropsWithChildren) {
  return <Context.Provider value={useModel()}>{children}</Context.Provider>;
}
export function useLedger() {
  return useContext(Context)!;
}
