'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState, Entry, PartySummary, SubAccountRecord } from '@/lib/types';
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
  deleteSubAccountFromDb,
  fetchEntriesFromDb,
  fetchPartiesFromDb,
  fetchSubAccountsFromDb,
  insertEntryIntoDb,
  isSupabaseConfigured,
  RBOOK_TABLES,
  supabase,
  updateEntryInDb,
  upsertPartyInDb,
  upsertSubAccountInDb,
} from '@/lib/supabase';

interface KhataCtx {
  isLoaded: boolean;
  isBackendConnected: boolean;
  entries: Entry[];
  parties: PartySummary[];
  subAccounts: SubAccountRecord[];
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
  addSubAccount: (party: string, name: string, phone?: string) => Promise<void>;
  deleteSubAccount: (party: string, name: string) => Promise<void>;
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
          const [dbEntries, dbParties, dbSubAccounts] = await Promise.all([
            fetchEntriesFromDb(),
            fetchPartiesFromDb(),
            fetchSubAccountsFromDb(),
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
            // Migrate sub-accounts
            for (const sub of local.subAccounts || []) {
              if (sub.party && sub.name) {
                await upsertPartyInDb(sub.party);
                await upsertSubAccountInDb(sub.party, sub.name, sub.phone || '');
              }
            }
            // Migrate entries
            for (const e of local.entries) {
              await insertEntryIntoDb({
                type: e.type,
                amount: e.amount,
                party: e.party,
                subAccount: e.subAccount || '',
                account: e.account,
                date: e.date,
                note: e.note || '',
              });
            }

            // Refetch after migration
            const [syncedEntries, syncedParties, syncedSubAccounts] = await Promise.all([
              fetchEntriesFromDb(),
              fetchPartiesFromDb(),
              fetchSubAccountsFromDb(),
            ]);

            if (!isCancelled) {
              const nextState: AppState = {
                entries: syncedEntries,
                parties: syncedParties,
                subAccounts: syncedSubAccounts,
              };
              setState(nextState);
              saveState(nextState);
              setIsBackendConnected(true);
              setIsLoaded(true);
            }
            return;
          }

          const defaultParties = dbParties.length > 0
            ? dbParties
            : [{ name: 'Owner / Myself' }];

          const nextState: AppState = {
            entries: dbEntries,
            parties: defaultParties,
            subAccounts: dbSubAccounts,
          };
          setState(nextState);
          // Keep localStorage updated as cache
          saveState(nextState);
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
              subAccount: (row.sub_account || '').trim(),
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
                      subAccount: (row.sub_account || '').trim(),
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
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: RBOOK_TABLES.SUB_ACCOUNTS },
        payload => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as { party_name?: string; name?: string; phone?: string };
            if (row?.party_name && row?.name) {
              const pKey = row.party_name.trim().toLowerCase();
              const sKey = row.name.trim().toLowerCase();
              setState(s => {
                const existing = s.subAccounts || [];
                const filtered = existing.filter(
                  sub =>
                    !(
                      sub.party.trim().toLowerCase() === pKey &&
                      sub.name.trim().toLowerCase() === sKey
                    )
                );
                return {
                  ...s,
                  subAccounts: [
                    ...filtered,
                    {
                      party: row.party_name!.trim(),
                      name: row.name!.trim(),
                      phone: row.phone || '',
                    },
                  ],
                };
              });
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { party_name?: string; name?: string };
            if (oldRow?.party_name && oldRow?.name) {
              setState(s => ({
                ...s,
                subAccounts: (s.subAccounts || []).filter(
                  sub =>
                    !(
                      sub.party === oldRow.party_name &&
                      sub.name === oldRow.name
                    )
                ),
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
    () => buildPartiesSummary(state.entries, state.parties, state.subAccounts || []),
    [state.entries, state.parties, state.subAccounts]
  );

  const subAccounts = useMemo(() => state.subAccounts || [], [state.subAccounts]);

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

  // Helper to register party + optional sub-account in local state without duplication
  function registerPartyAndSub(
    s: AppState,
    partyName: string,
    subName = '',
    phone = ''
  ): Pick<AppState, 'parties' | 'subAccounts'> {
    const cleanParty = partyName.trim();
    const cleanSub = subName.trim();
    const pKey = cleanParty.toLowerCase();

    const partyExists = s.parties.some(p => p.name.trim().toLowerCase() === pKey);
    const nextParties =
      cleanParty && !partyExists
        ? [...s.parties, { name: cleanParty, phone: cleanSub ? '' : phone.trim() }]
        : s.parties;

    const currentSubs = s.subAccounts || [];
    let nextSubs = currentSubs;
    if (cleanParty && cleanSub) {
      const sKey = cleanSub.toLowerCase();
      const subExists = currentSubs.some(
        sub =>
          sub.party.trim().toLowerCase() === pKey &&
          sub.name.trim().toLowerCase() === sKey
      );
      if (!subExists) {
        nextSubs = [
          ...currentSubs,
          { party: cleanParty, name: cleanSub, phone: phone.trim() },
        ];
      }
    }

    return { parties: nextParties, subAccounts: nextSubs };
  }

  // Mutations
  const addEntry = useCallback(
    async (entry: Omit<Entry, 'id' | 'runningBalance'>) => {
      const tempId = Date.now();
      const cleanSub = (entry.subAccount || '').trim();
      const newEntry: Entry = {
        ...entry,
        subAccount: cleanSub,
        id: tempId,
      };

      // 1. Optimistic local state update
      setState(s => ({
        ...s,
        ...registerPartyAndSub(s, entry.party, cleanSub),
        entries: [...s.entries, newEntry],
      }));

      // 2. Persist to Supabase DB if backend configured
      if (isSupabaseConfigured && supabase) {
        try {
          await upsertPartyInDb(entry.party);
          if (cleanSub) {
            await upsertSubAccountInDb(entry.party, cleanSub);
          }
          const inserted = await insertEntryIntoDb(newEntry);
          // Replace temp id with real database id
          setState(s => ({
            ...s,
            entries: s.entries.map(e => (e.id === tempId ? inserted : e)),
          }));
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
      const cleanSub =
        updated.subAccount !== undefined ? updated.subAccount.trim() : undefined;
      const patch =
        cleanSub !== undefined ? { ...updated, subAccount: cleanSub } : updated;

      let resolvedParty = updated.party?.trim() || '';

      // 1. Optimistic update
      setState(s => {
        const existing = s.entries.find(e => e.id === id);
        if (!resolvedParty && existing) {
          resolvedParty = existing.party;
        }
        const partyToUse = resolvedParty;
        const subToUse = cleanSub ?? existing?.subAccount ?? '';
        return {
          ...s,
          ...(partyToUse ? registerPartyAndSub(s, partyToUse, subToUse) : {}),
          entries: s.entries.map(e => (e.id === id ? { ...e, ...patch } : e)),
        };
      });

      // 2. Persist to Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          if (resolvedParty) {
            await upsertPartyInDb(resolvedParty);
            if (cleanSub) {
              await upsertSubAccountInDb(resolvedParty, cleanSub);
            }
          }
          await updateEntryInDb(id, patch);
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
      setState(s => ({
        ...s,
        ...registerPartyAndSub(s, trimmed, '', phone),
      }));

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
          subAccounts: (s.subAccounts || []).filter(
            sub => sub.party.trim().toLowerCase() !== k
          ),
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

  const addSubAccount = useCallback(
    async (party: string, name: string, phone = '') => {
      const cleanParty = party.trim();
      const cleanName = name.trim();
      if (!cleanParty || !cleanName) return;

      // 1. Optimistic update
      setState(s => ({
        ...s,
        ...registerPartyAndSub(s, cleanParty, cleanName, phone),
      }));

      // 2. Persist to Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          await upsertPartyInDb(cleanParty);
          await upsertSubAccountInDb(cleanParty, cleanName, phone);
        } catch (err) {
          console.error('Failed to save sub-account to Supabase:', err);
        }
      }
    },
    []
  );

  const deleteSubAccount = useCallback(
    async (party: string, name: string) => {
      const cleanParty = party.trim();
      const cleanName = name.trim();
      if (!cleanParty || !cleanName) return;

      const pKey = cleanParty.toLowerCase();
      const sKey = cleanName.toLowerCase();

      // 1. Optimistic update
      setState(s => ({
        ...s,
        subAccounts: (s.subAccounts || []).filter(
          sub =>
            !(
              sub.party.trim().toLowerCase() === pKey &&
              sub.name.trim().toLowerCase() === sKey
            )
        ),
      }));

      // 2. Persist to Supabase DB
      if (isSupabaseConfigured && supabase) {
        try {
          await deleteSubAccountFromDb(cleanParty, cleanName);
        } catch (err) {
          console.error('Failed to delete sub-account from Supabase:', err);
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
        subAccounts,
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
        addSubAccount,
        deleteSubAccount,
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
