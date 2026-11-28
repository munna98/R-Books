'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  AppState,
  Categories,
  Loan,
  LoanKind,
  Person,
  PersonEntry,
  Transaction,
  TxKind,
} from '@/lib/types';
import {
  bal,
  buildPeopleList,
  DEFAULT_ACCOUNTS,
  isoDate,
  loadState,
  loanContrib,
  makeDefault,
  r2,
  saveState,
  sum,
} from '@/lib/store';

// ─── Context shape ───────────────────────────────────────────────────────────

interface KhataCtx {
  state: AppState;
  accounts: string[];
  isLoaded: boolean;
  // derived
  total: number;
  accBal: (a: string) => number;
  monthTx: (month: string) => Transaction[];
  peopleList: PersonEntry[];
  // mutations
  addTx: (tx: Omit<Transaction, 'id'>) => void;
  updateTx: (id: number, tx: Partial<Omit<Transaction, 'id'>>) => void;
  delTx: (id: number) => void;
  addLoan: (loan: Omit<Loan, 'id'>) => void;
  updateLoan: (id: number, loan: Partial<Omit<Loan, 'id'>>) => void;
  delLoan: (id: number) => void;
  addPerson: (p: Person) => void;
  updatePerson: (oldKey: string, p: Person) => void;
  deletePerson: (key: string) => void;
  addCategory: (kind: TxKind, name: string, emoji: string) => void;
  updateCategory: (kind: TxKind, oldName: string, newName: string, emoji: string) => void;
  deleteCategory: (kind: TxKind, name: string) => void;
  ensurePerson: (name: string) => void;
}

const Ctx = createContext<KhataCtx | null>(null);

export function KhataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(makeDefault);
  const [isLoaded, setIsLoaded] = useState(false);

  // load from localStorage on client mount
  useEffect(() => {
    setState(loadState());
    setIsLoaded(true);
  }, []);

  // persist on every change once loaded
  useEffect(() => {
    if (isLoaded) {
      saveState(state);
    }
  }, [state, isLoaded]);

  const accounts = useMemo(() => DEFAULT_ACCOUNTS, []);

  /* ── derived ── */
  const loanSum = useCallback(
    (filter: (l: Loan) => boolean) =>
      state.loans.filter(filter).reduce((n, l) => n + loanContrib(l), 0),
    [state.loans]
  );

  const total = useMemo(
    () => bal(state.tx) - loanSum(() => true),
    [state.tx, loanSum]
  );

  const accBal = useCallback(
    (a: string) =>
      bal(state.tx.filter(t => t.ac === a)) - loanSum(l => l.ac === a),
    [state.tx, loanSum]
  );

  const monthTx = useCallback(
    (month: string) =>
      state.tx
        .filter(t => t.d.startsWith(month))
        .sort((a, b) => b.d.localeCompare(a.d) || b.id - a.id),
    [state.tx]
  );

  const peopleList = useMemo(() => buildPeopleList(state), [state]);

  /* ── mutations ── */
  const addTx = useCallback((tx: Omit<Transaction, 'id'>) => {
    setState(s => ({ ...s, tx: [...s.tx, { ...tx, id: Date.now() }] }));
  }, []);

  const updateTx = useCallback((id: number, tx: Partial<Omit<Transaction, 'id'>>) => {
    setState(s => ({
      ...s,
      tx: s.tx.map(t => (t.id === id ? { ...t, ...tx } : t)),
    }));
  }, []);

  const delTx = useCallback((id: number) => {
    setState(s => ({ ...s, tx: s.tx.filter(t => t.id !== id) }));
  }, []);

  const addLoan = useCallback((loan: Omit<Loan, 'id'>) => {
    setState(s => ({ ...s, loans: [...s.loans, { ...loan, id: Date.now() }] }));
  }, []);

  const updateLoan = useCallback((id: number, loan: Partial<Omit<Loan, 'id'>>) => {
    setState(s => ({
      ...s,
      loans: s.loans.map(l => (l.id === id ? { ...l, ...loan } : l)),
    }));
  }, []);

  const delLoan = useCallback((id: number) => {
    setState(s => ({ ...s, loans: s.loans.filter(l => l.id !== id) }));
  }, []);

  const ensurePerson = useCallback((name: string) => {
    setState(s => {
      const k = name.toLowerCase();
      if (s.people.some(p => p.k === k)) return s;
      return { ...s, people: [...s.people, { k, name, phone: '' }] };
    });
  }, []);

  const addPerson = useCallback((p: Person) => {
    setState(s => ({ ...s, people: [...s.people, p] }));
  }, []);

  const updatePerson = useCallback((oldKey: string, p: Person) => {
    setState(s => ({
      ...s,
      people: s.people.map(x => (x.k === oldKey ? p : x)),
      loans: s.loans.map(l =>
        l.p.toLowerCase() === oldKey ? { ...l, p: p.name } : l
      ),
    }));
  }, []);

  const deletePerson = useCallback((key: string) => {
    setState(s => ({ ...s, people: s.people.filter(x => x.k !== key) }));
  }, []);

  const addCategory = useCallback((kind: TxKind, name: string, emoji: string) => {
    setState(s => ({
      ...s,
      cats: { ...s.cats, [kind]: { ...s.cats[kind], [name]: emoji } },
    }));
  }, []);

  const updateCategory = useCallback(
    (kind: TxKind, oldName: string, newName: string, emoji: string) => {
      setState(s => {
        const rebuilt: Record<string, string> = {};
        for (const [c, e] of Object.entries(s.cats[kind])) {
          if (c === oldName) rebuilt[newName] = emoji;
          else rebuilt[c] = e;
        }
        const tx = newName !== oldName
          ? s.tx.map(t => t.k === kind && t.c === oldName ? { ...t, c: newName } : t)
          : s.tx;
        return { ...s, cats: { ...s.cats, [kind]: rebuilt }, tx };
      });
    },
    []
  );

  const deleteCategory = useCallback((kind: TxKind, name: string) => {
    setState(s => {
      const updated = { ...s.cats[kind] };
      delete updated[name];
      return { ...s, cats: { ...s.cats, [kind]: updated } };
    });
  }, []);

  const ctx: KhataCtx = useMemo(
    () => ({
      state,
      accounts,
      isLoaded,
      total,
      accBal,
      monthTx,
      peopleList,
      addTx,
      updateTx,
      delTx,
      addLoan,
      updateLoan,
      delLoan,
      addPerson,
      updatePerson,
      deletePerson,
      addCategory,
      updateCategory,
      deleteCategory,
      ensurePerson,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state]
  );

  return <Ctx.Provider value={ctx}>{children}</Ctx.Provider>;
}

export function useKhata(): KhataCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useKhata must be inside KhataProvider');
  return c;
}
