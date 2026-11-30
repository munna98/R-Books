'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState, Entry, PartySummary } from '@/lib/types';
import {
  buildPartiesSummary,
  computeRunningBalances,
  DEFAULT_ACCOUNTS,
  loadState,
  makeDefault,
  r2,
  saveState,
} from '@/lib/store';
import {
  deleteEntryFromDb,
  deletePartyFromDb,
  fetchEntriesFromDb,
  fetchPartiesFromDb,
  insertEntryIntoDb,
  isSupabaseConfigured,
  RBOOK_TABLES,
  supabase,
  updateEntryInDb,
  upsertPartyInDb,
} from '@/lib/supabase';

interface KhataCtx {
  isLoaded: boolean;
  isBackendConnected: boolean;
  entries: Entry[];
  parties: PartySummary[];
  accounts: string[];
  totalBalance: number;
  totalIn: number;
  totalOut: number;
  cashBalance: number;
  bankBalance: number;
  addEntry: (entry: Omit<Entry, 'id' | 'runningBalance'>) => Promise<void>;
  updateEntry: (id: number, entry: Partial<Omit<Entry, 'id' | 'runningBalance'>>) => Promise<void>;
  deleteEntry: (id: number) => Promise<void>;
  addParty: (name: string, phone?: string) => Promise<void>;
  deleteParty: (name: string) => Promise<void>;
  allPartyNames: string[];
}

const Ctx = createContext<KhataCtx | null>(null);

export function KhataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(makeDefault);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isBackendConnected, setIsBackendConnected] = useState(false);

  // Initial load: Supabase DB if configured, otherwise localStorage
  useEffect(() => {
    let isCancelled = false;

    async function initializeData() {
      if (isSupabaseConfigured && supabase) {
        try {
          const [dbEntries, dbParties] = await Promise.all([
            fetchEntriesFromDb(),
            fetchPartiesFromDb(),
          ]);

          if (isCancelled) return;

          // Check if DB is empty but we have local records to migrate
          const local = loadState();
          if (
            dbEntries.length === 0 &&
            dbParties.length === 0 &&
            (local.entries.length > 0 || local.parties.length > 1)
          ) {
            console.log('Migrating local entries to Supabase backend...');
            // Migrate parties
            for (const p of local.parties) {
              if (p.name) {
                await upsertPartyInDb(p.name, p.phone || '');
              }
            }
            // Migrate entries
            for (const e of local.entries) {
              await insertEntryIntoDb({
                type: e.type,
                amount: e.amount,
                party: e.party,
                account: e.account,
                date: e.date,
                note: e.note || '',
              });
            }

            // Refetch after migration
            const [syncedEntries, syncedParties] = await Promise.all([
              fetchEntriesFromDb(),
              fetchPartiesFromDb(),
            ]);

            if (!isCancelled) {
              setState({
                entries: syncedEntries,
                parties: syncedParties,
              });
              saveState({ entries: syncedEntries, parties: syncedParties });
              setIsBackendConnected(true);
              setIsLoaded(true);
            }
            return;
          }

          const defaultParties = dbParties.length > 0
            ? dbParties
            : [{ name: 'Owner / Myself' }];

          setState({
            entries: dbEntries,
            parties: defaultParties,
          });
          // Keep localStorage updated as cache
          saveState({ entries: dbEntries, parties: defaultParties });
          setIsBackendConnected(true);
          setIsLoaded(true);
        } catch (err) {
          console.error('Failed to load from Supabase DB, falling back to local storage:', err);
          if (!isCancelled) {
            setState(loadState());
            setIsLoaded(true);
          }
        }
      } else {
        // Fallback to local storage
        if (!isCancelled) {
          setState(loadState());
          setIsLoaded(true);
        }
      }
    }

    initializeData();

    return () => {
      isCancelled = true;
    };
  }, []);

  // Supabase Realtime subscriptions
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('rbook_realtime_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: RBOOK_TABLES.ENTRIES },
        payload => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as any;
            const newEntry: Entry = {
              id: Number(row.id),
              type: row.type,
              amount: Number(row.amount),
              party: row.party,
              account: row.account || 'Cash',
              date: row.date,
              note: row.note || '',
            };
            setState(s => {
              // Avoid duplicates if already added optimistically
              if (s.entries.some(e => e.id === newEntry.id)) return s;
              const nextEntries = [...s.entries, newEntry].sort(
                (a, b) => a.date.localeCompare(b.date) || a.id - b.id
              );
              return { ...s, entries: nextEntries };
            });
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as any;
            setState(s => ({
              ...s,
              entries: s.entries.map(e =>
                e.id === Number(row.id)
                  ? {
                      ...e,
                      type: row.type,
                      amount: Number(row.amount),
                      party: row.party,
                      account: row.account || 'Cash',
                      date: row.date,
                      note: row.note || '',
                    }
                  : e
              ),
            }));
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as any;
            if (oldRow?.id) {
              setState(s => ({
                ...s,
                entries: s.entries.filter(e => e.id !== Number(oldRow.id)),
              }));
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: RBOOK_TABLES.PARTIES },
        payload => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as any;
            if (row?.name) {
              setState(s => {
                const k = row.name.trim().toLowerCase();
                const filtered = s.parties.filter(p => p.name.trim().toLowerCase() !== k);
                return {
                  ...s,
                  parties: [...filtered, { name: row.name.trim(), phone: row.phone || '' }],
                };
              });
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as any;
            if (oldRow?.name) {
              setState(s => ({
                ...s,
                parties: s.parties.filter(p => p.name !== oldRow.name),
              }));
            }
          }
        }
      )
      .subscribe();

    return () => {
      if (supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  // Persist local backup whenever state changes once loaded
  useEffect(() => {
    if (isLoaded) {
      saveState(state);
    }
  }, [state, isLoaded]);

  const accounts = useMemo(() => DEFAULT_ACCOUNTS, []);

  // Entries with running balance attached
  const entries = useMemo(
    () => computeRunningBalances(state.entries),
    [state.entries]
  );

  // Summary by party / account
  const parties = useMemo(
    () => buildPartiesSummary(state.entries, state.parties),
    [state.entries, state.parties]
  );

  const allPartyNames = useMemo(() => {
    const set = new Set<string>();
    state.parties.forEach(p => set.add(p.name));
    state.entries.forEach(e => {
      if (e.party) set.add(e.party);
    });
    return Array.from(set);
  }, [state.parties, state.entries]);

  // Overall totals
  const totalIn = useMemo(
    () => r2(state.entries.filter(e => e.type === 'in').reduce((s, e) => s + e.amount, 0)),
    [state.entries]
  );

  const totalOut = useMemo(
    () => r2(state.entries.filter(e => e.type === 'out').reduce((s, e) => s + e.amount, 0)),
    [state.entries]
  );

  const totalBalance = useMemo(() => r2(totalIn - totalOut), [totalIn, totalOut]);

  const cashBalance = useMemo(() => {
    const cIn = state.entries
      .filter(e => e.account === 'Cash' && e.type === 'in')
      .reduce((s, e) => s + e.amount, 0);
    const cOut = state.entries
      .filter(e => e.account === 'Cash' && e.type === 'out')
      .reduce((s, e) => s + e.amount, 0);
    return r2(cIn - cOut);
  }, [state.entries]);

  const bankBalance = useMemo(() => {
    const bIn = state.entries
      .filter(e => e.account === 'Bank' && e.type === 'in')
      .reduce((s, e) => s + e.amount, 0);
    const bOut = state.entries
      .filter(e => e.account === 'Bank' && e.type === 'out')
      .reduce((s, e) => s + e.amount, 0);
    return r2(bIn - bOut);
  }, [state.entries]);

  // Mutations
  const addEntry = useCallback(
    async (entry: Omit<Entry, 'id' | 'runningBalance'>) => {
      const tempId = Date.now();
      const newEntry: Entry = {
        ...entry,
        id: tempId,
      };

      // 1. Optimistic local state update
      setState(s => {
        const partyExists = s.parties.some(
          p => p.name.trim().toLowerCase() === entry.party.trim().toLowerCase()
        );
        const newParties = partyExists
          ? s.parties
          : [...s.parties, { name: entry.party.trim() }];

        return {
          ...s,
          entries: [...s.entries, newEntry],
          parties: newParties,
        };
      });

      // 2. Persist to Supabase DB if backend configured
      if (isSupabaseConfigured && supabase) {
        try {
          const inserted = await insertEntryIntoDb(entry);
          // Replace temp id with real database id
          setState(s => ({
            ...s,
            entries: s.entries.map(e => (e.id === tempId ? inserted : e)),
          }));
          // Ensure party exists in rbook_parties
          await upsertPartyInDb(entry.party);
        } catch (err) {
          console.error('Failed to save entry to Supabase:', err);
        }
      }
    },
    []
  );

  const updateEntry = useCallback(
    async (
      id: number,
      updated: Partial<Omit<Entry, 'id' | 'runningBalance'>>
    ) => {
      // 1. Optimistic update
      setState(s => ({
        ...s,
        entries: s.entries.map(e => (e.id === id ? { ...e, ...updated } : e)),
      }));

      // 2. Persist to Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          await updateEntryInDb(id, updated);
          if (updated.party) {
            await upsertPartyInDb(updated.party);
          }
        } catch (err) {
          console.error('Failed to update entry in Supabase:', err);
        }
      }
    },
    []
  );

  const deleteEntry = useCallback(
    async (id: number) => {
      // 1. Optimistic update
      setState(s => ({
        ...s,
        entries: s.entries.filter(e => e.id !== id),
      }));

      // 2. Delete from Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          await deleteEntryFromDb(id);
        } catch (err) {
          console.error('Failed to delete entry in Supabase:', err);
        }
      }
    },
    []
  );

  const addParty = useCallback(
    async (name: string, phone = '') => {
      const trimmed = name.trim();
      if (!trimmed) return;

      // 1. Optimistic update
      setState(s => {
        const k = trimmed.toLowerCase();
        if (s.parties.some(p => p.name.trim().toLowerCase() === k)) return s;
        return {
          ...s,
          parties: [...s.parties, { name: trimmed, phone: phone.trim() }],
        };
      });

      // 2. Persist to Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          await upsertPartyInDb(trimmed, phone);
        } catch (err) {
          console.error('Failed to save party to Supabase:', err);
        }
      }
    },
    []
  );

  const deleteParty = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      // 1. Optimistic update
      setState(s => {
        const k = trimmed.toLowerCase();
        return {
          ...s,
          parties: s.parties.filter(p => p.name.trim().toLowerCase() !== k),
        };
      });

      // 2. Persist to Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          await deletePartyFromDb(trimmed);
        } catch (err) {
          console.error('Failed to delete party from Supabase:', err);
        }
      }
    },
    []
  );

  return (
    <Ctx.Provider
      value={{
        isLoaded,
        isBackendConnected,
        entries,
        parties,
        accounts,
        totalBalance,
        totalIn,
        totalOut,
        cashBalance,
        bankBalance,
        addEntry,
        updateEntry,
        deleteEntry,
        addParty,
        deleteParty,
        allPartyNames,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useKhata() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useKhata must be inside KhataProvider');
  return c;
}
