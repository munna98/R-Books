'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, CategorySummary, Entry, PartySummary } from '@/lib/types';
import {
  buildCategoriesSummary,
  computeRunningBalances,
  DEFAULT_ACCOUNTS,
  DEFAULT_CATEGORY,
  loadState,
  makeDefault,
  r2,
  saveState,
} from '@/lib/store';
import {
  createReceiptLocalKey,
  deleteLocalReceipt,
  saveLocalReceipt,
  validateReceiptImage,
} from '@/lib/receipts';
import {
  deleteCategoryFromDb,
  deleteEntryFromDb,
  deletePartyFromDb,
  deleteReceiptImage,
  fetchCategoriesFromDb,
  fetchEntriesFromDb,
  fetchPartiesFromDb,
  getSupabaseConfigDiagnostic,
  insertEntryIntoDb,
  isSupabaseConfigured,
  RBOOK_TABLES,
  supabase,
  updateEntryInDb,
  upsertCategoryInDb,
  upsertPartyInDb,
  updatePartyInDb,
  uploadReceiptImage,
} from '@/lib/supabase';

export type BackendStatus = 'connecting' | 'connected' | 'error' | 'unconfigured';

export interface EntryReceiptUpdateOptions {
  receiptFile?: File | null;
  removeReceipt?: boolean;
}

interface KhataCtx {
  isLoaded: boolean;
  isBackendConnected: boolean;
  backendStatus: BackendStatus;
  backendError: string | null;
  retrySync: () => Promise<void>;
  entries: Entry[];
  categories: CategorySummary[];
  parties: PartySummary[];
  accounts: string[];
  totalBalance: number;
  totalIn: number;
  totalOut: number;
  cashBalance: number;
  bankBalance: number;
  addEntry: (
    entry: Omit<Entry, 'id' | 'runningBalance'>,
    receiptFile?: File | null
  ) => Promise<void>;
  updateEntry: (
    id: number,
    entry: Partial<Omit<Entry, 'id' | 'runningBalance'>>,
    options?: EntryReceiptUpdateOptions
  ) => Promise<void>;
  deleteEntry: (id: number) => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  deleteCategory: (name: string) => Promise<void>;
  addParty: (category: string, name: string, phone?: string) => Promise<void>;
  updateParty: (
    oldCategory: string,
    oldName: string,
    next: { category: string; name: string; phone?: string }
  ) => Promise<void>;
  deleteParty: (category: string, name: string) => Promise<void>;
  allCategoryNames: string[];
  allPartyNames: string[];
}

const Ctx = createContext<KhataCtx | null>(null);

export function KhataProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(makeDefault);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [backendStatus, setBackendStatus] = useState<BackendStatus>(
    isSupabaseConfigured ? 'connecting' : 'unconfigured'
  );
  const [backendError, setBackendError] = useState<string | null>(() =>
    isSupabaseConfigured ? null : getSupabaseConfigDiagnostic()
  );
  const entriesRef = useRef<Entry[]>(state.entries);

  useEffect(() => {
    entriesRef.current = state.entries;
  }, [state.entries]);

  const performSync = useCallback(async (isInitial = false): Promise<void> => {
    if (!isSupabaseConfigured || !supabase) {
      setBackendStatus('unconfigured');
      setBackendError(getSupabaseConfigDiagnostic());
      setIsBackendConnected(false);
      if (isInitial) {
        setState(loadState());
        setIsLoaded(true);
      }
      return;
    }

    try {
      const [dbCategories, dbParties, dbEntries] = await Promise.all([
        fetchCategoriesFromDb(),
        fetchPartiesFromDb(),
        fetchEntriesFromDb(),
      ]);

      const localById = new Map(entriesRef.current.map(e => [e.id, e]));
      const mergedEntries = dbEntries.map(e => {
        const local = localById.get(e.id);
        if (!local?.receiptLocalKey) return e;
        return {
          ...e,
          receiptLocalKey: local.receiptLocalKey,
          receiptName: local.receiptName,
          receiptMimeType: local.receiptMimeType,
          receiptSize: local.receiptSize,
        };
      });

      const hasAnyDbData =
        dbCategories.length > 0 || dbParties.length > 0 || mergedEntries.length > 0;

      const nextState: AppState = hasAnyDbData
        ? {
            entries: mergedEntries,
            categories: dbCategories,
            parties: dbParties,
          }
        : makeDefault();

      setState(nextState);
      saveState(nextState);
      setIsBackendConnected(true);
      setBackendStatus('connected');
      setBackendError(null);
      setIsLoaded(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : String(err);
      console.error('Failed to load from Supabase DB, falling back to local storage:', err);
      setIsBackendConnected(false);
      setBackendStatus('error');
      setBackendError(msg || 'Failed to connect to Supabase');
      if (isInitial) {
        setState(loadState());
        setIsLoaded(true);
      }
    }
  }, []);

  const retrySync = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setBackendStatus('connecting');
    await performSync(false);
  }, [performSync]);

  // Initial load & visibility re-sync: Supabase DB if configured, otherwise localStorage
  useEffect(() => {
    let isCancelled = false;

    async function runInitial() {
      if (isCancelled) return;
      await performSync(true);
    }

    if (isSupabaseConfigured && supabase) {
      Promise.resolve().then(runInitial);

      const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          performSync(false);
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => {
        isCancelled = true;
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }

    Promise.resolve().then(() => {
      if (!isCancelled) {
        setState(loadState());
        setIsLoaded(true);
      }
    });

    return () => {
      isCancelled = true;
    };
  }, [performSync]);

  // Supabase Realtime subscriptions
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const channel = supabase
      .channel('rbook_realtime_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: RBOOK_TABLES.CATEGORIES },
        payload => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const row = payload.new as { name?: string };
            if (row?.name) {
              const clean = row.name.trim();
              const k = clean.toLowerCase();
              setState(s => {
                if (s.categories.some(c => c.name.trim().toLowerCase() === k)) return s;
                return {
                  ...s,
                  categories: [...s.categories, { name: clean }],
                };
              });
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { name?: string };
            if (oldRow?.name) {
              const k = oldRow.name.trim().toLowerCase();
              setState(s => ({
                ...s,
                categories: s.categories.filter(c => c.name.trim().toLowerCase() !== k),
                parties: s.parties.filter(p => p.category.trim().toLowerCase() !== k),
                entries: s.entries.filter(e => e.category.trim().toLowerCase() !== k),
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
            const row = payload.new as { category_name?: string; name?: string; phone?: string };
            if (row?.category_name && row?.name) {
              const cKey = row.category_name.trim().toLowerCase();
              const pKey = row.name.trim().toLowerCase();
              setState(s => {
                const filtered = s.parties.filter(
                  p =>
                    !(
                      p.category.trim().toLowerCase() === cKey &&
                      p.name.trim().toLowerCase() === pKey
                    )
                );
                return {
                  ...s,
                  parties: [
                    ...filtered,
                    {
                      category: row.category_name!.trim(),
                      name: row.name!.trim(),
                      phone: row.phone || '',
                    },
                  ],
                };
              });
            }
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { category_name?: string; name?: string };
            if (oldRow?.category_name && oldRow?.name) {
              const cKey = oldRow.category_name.trim().toLowerCase();
              const pKey = oldRow.name.trim().toLowerCase();
              setState(s => ({
                ...s,
                parties: s.parties.filter(
                  p =>
                    !(
                      p.category.trim().toLowerCase() === cKey &&
                      p.name.trim().toLowerCase() === pKey
                    )
                ),
                entries: s.entries.filter(
                  e =>
                    !(
                      e.category.trim().toLowerCase() === cKey &&
                      e.party.trim().toLowerCase() === pKey
                    )
                ),
              }));
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: RBOOK_TABLES.ENTRIES },
        payload => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new as {
              id: number | string;
              type: 'in' | 'out';
              amount: number | string;
              category?: string;
              party: string;
              account?: string;
              date: string;
              note?: string | null;
              receipt_path?: string | null;
            };
            const newEntry: Entry = {
              id: Number(row.id),
              type: row.type,
              amount: Number(row.amount),
              category: (row.category || DEFAULT_CATEGORY).trim(),
              party: row.party,
              account: row.account || 'Cash',
              date: row.date,
              note: row.note || '',
              receiptPath: row.receipt_path || undefined,
            };
            setState(s => {
              if (s.entries.some(e => e.id === newEntry.id)) return s;
              const nextEntries = [...s.entries, newEntry].sort(
                (a, b) => a.date.localeCompare(b.date) || a.id - b.id
              );
              return { ...s, entries: nextEntries };
            });
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new as {
              id: number | string;
              type: 'in' | 'out';
              amount: number | string;
              category?: string;
              party: string;
              account?: string;
              date: string;
              note?: string | null;
              receipt_path?: string | null;
            };
            setState(s => ({
              ...s,
              entries: s.entries.map(e =>
                e.id === Number(row.id)
                  ? {
                      ...e,
                      type: row.type,
                      amount: Number(row.amount),
                      category: (row.category || DEFAULT_CATEGORY).trim(),
                      party: row.party,
                      account: row.account || 'Cash',
                      date: row.date,
                      note: row.note || '',
                      receiptPath:
                        row.receipt_path !== undefined
                          ? row.receipt_path || undefined
                          : e.receiptPath,
                    }
                  : e
              ),
            }));
          } else if (payload.eventType === 'DELETE') {
            const oldRow = payload.old as { id?: number | string };
            if (oldRow?.id) {
              setState(s => ({
                ...s,
                entries: s.entries.filter(e => e.id !== Number(oldRow.id)),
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

  // Full hierarchy: Categories -> Parties -> Entries
  const categories = useMemo(
    () => buildCategoriesSummary(state.entries, state.categories, state.parties),
    [state.entries, state.categories, state.parties]
  );

  // Flat summary list of all parties across all categories
  const parties = useMemo(
    () => categories.flatMap(c => c.parties),
    [categories]
  );

  const allCategoryNames = useMemo(() => {
    const set = new Set<string>();
    categories.forEach(c => set.add(c.name));
    return Array.from(set);
  }, [categories]);

  const allPartyNames = useMemo(() => {
    const set = new Set<string>();
    parties.forEach(p => set.add(p.name));
    return Array.from(set);
  }, [parties]);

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

  // Helper to register category + optional party in local state without duplication
  function registerCategoryAndParty(
    s: AppState,
    categoryName: string,
    partyName = '',
    phone = ''
  ): Pick<AppState, 'categories' | 'parties'> {
    const cleanCat = categoryName.trim() || DEFAULT_CATEGORY;
    const cleanParty = partyName.trim();
    const cKey = cleanCat.toLowerCase();

    const catExists = s.categories.some(c => c.name.trim().toLowerCase() === cKey);
    const nextCategories = !catExists
      ? [...s.categories, { name: cleanCat }]
      : s.categories;

    let nextParties = s.parties;
    if (cleanParty) {
      const pKey = cleanParty.toLowerCase();
      const partyExists = s.parties.some(
        p =>
          p.category.trim().toLowerCase() === cKey &&
          p.name.trim().toLowerCase() === pKey
      );
      if (!partyExists) {
        nextParties = [
          ...s.parties,
          { category: cleanCat, name: cleanParty, phone: phone.trim() },
        ];
      }
    }

    return { categories: nextCategories, parties: nextParties };
  }

  const addEntry = useCallback(
    async (
      entry: Omit<Entry, 'id' | 'runningBalance'>,
      receiptFile?: File | null
    ) => {
      const cleanCategory = entry.category.trim() || DEFAULT_CATEGORY;
      const cleanParty = entry.party.trim();
      if (!cleanParty) return;

      if (receiptFile) {
        const validationError = validateReceiptImage(receiptFile);
        if (validationError) throw new Error(validationError);
      }

      const tempId = Date.now();
      let localKey: string | undefined;
      if (receiptFile) {
        localKey = createReceiptLocalKey();
        try {
          await saveLocalReceipt(localKey, receiptFile);
        } catch (err) {
          console.error('Failed to save receipt locally:', err);
          localKey = undefined;
        }
      }

      const localReceiptFields: Partial<Entry> = receiptFile
        ? {
            ...(localKey ? { receiptLocalKey: localKey } : {}),
            receiptName: receiptFile.name,
            receiptMimeType: receiptFile.type,
            receiptSize: receiptFile.size,
          }
        : {};

      const newEntry: Entry = {
        ...entry,
        ...localReceiptFields,
        category: cleanCategory,
        party: cleanParty,
        id: tempId,
      };

      setState(s => ({
        ...s,
        ...registerCategoryAndParty(s, cleanCategory, cleanParty),
        entries: [...s.entries, newEntry],
      }));

      if (isSupabaseConfigured && supabase) {
        try {
          await upsertPartyInDb(cleanCategory, cleanParty);
          const inserted = await insertEntryIntoDb(newEntry);
          const insertedWithLocal: Entry = {
            ...inserted,
            ...localReceiptFields,
          };

          setState(s => {
            const withoutRealDup = s.entries.filter(e => e.id !== inserted.id);
            return {
              ...s,
              entries: withoutRealDup.map(e =>
                e.id === tempId ? insertedWithLocal : e
              ),
            };
          });

          if (receiptFile) {
            const uploadedPath = await uploadReceiptImage(inserted.id, receiptFile);
            await updateEntryInDb(inserted.id, { receiptPath: uploadedPath });
            setState(s => ({
              ...s,
              entries: s.entries.map(e =>
                e.id === inserted.id ? { ...e, receiptPath: uploadedPath } : e
              ),
            }));
          }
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
      updated: Partial<Omit<Entry, 'id' | 'runningBalance'>>,
      options?: EntryReceiptUpdateOptions
    ) => {
      const receiptFile = options?.receiptFile ?? null;
      const removeReceipt = Boolean(options?.removeReceipt);

      if (receiptFile) {
        const validationError = validateReceiptImage(receiptFile);
        if (validationError) throw new Error(validationError);
      }

      const existing = entriesRef.current.find(e => e.id === id);
      const oldReceiptPath = existing?.receiptPath;
      const oldLocalKey = existing?.receiptLocalKey;

      let newLocalKey: string | undefined;
      if (receiptFile) {
        newLocalKey = createReceiptLocalKey();
        try {
          await saveLocalReceipt(newLocalKey, receiptFile);
        } catch (err) {
          console.error('Failed to save updated receipt locally:', err);
          newLocalKey = undefined;
        }
      }

      let resolvedCategory = updated.category?.trim() || existing?.category || '';
      let resolvedParty = updated.party?.trim() || existing?.party || '';

      const receiptStatePatch: Partial<Entry> = receiptFile
        ? {
            receiptPath: undefined,
            receiptLocalKey: newLocalKey,
            receiptName: receiptFile.name,
            receiptMimeType: receiptFile.type,
            receiptSize: receiptFile.size,
          }
        : removeReceipt
        ? {
            receiptPath: undefined,
            receiptLocalKey: undefined,
            receiptName: undefined,
            receiptMimeType: undefined,
            receiptSize: undefined,
          }
        : {};

      setState(s => {
        const current = s.entries.find(e => e.id === id);
        if (!resolvedCategory && current) resolvedCategory = current.category;
        if (!resolvedParty && current) resolvedParty = current.party;

        const catToUse = resolvedCategory || DEFAULT_CATEGORY;
        const partyToUse = resolvedParty;
        const patch: Partial<Entry> = {
          ...updated,
          ...receiptStatePatch,
          ...(updated.category !== undefined ? { category: catToUse } : {}),
          ...(updated.party !== undefined ? { party: partyToUse } : {}),
        };

        return {
          ...s,
          ...(partyToUse ? registerCategoryAndParty(s, catToUse, partyToUse) : {}),
          entries: s.entries.map(e => (e.id === id ? { ...e, ...patch } : e)),
        };
      });

      if ((receiptFile || removeReceipt) && oldLocalKey) {
        deleteLocalReceipt(oldLocalKey).catch(() => {});
      }

      if (isSupabaseConfigured && supabase) {
        try {
          if (resolvedParty) {
            await upsertPartyInDb(resolvedCategory || DEFAULT_CATEGORY, resolvedParty);
          }

          if (receiptFile) {
            const uploadedPath = await uploadReceiptImage(id, receiptFile);
            await updateEntryInDb(id, { ...updated, receiptPath: uploadedPath });
            setState(s => ({
              ...s,
              entries: s.entries.map(e =>
                e.id === id ? { ...e, receiptPath: uploadedPath } : e
              ),
            }));
            if (oldReceiptPath && oldReceiptPath !== uploadedPath) {
              deleteReceiptImage(oldReceiptPath).catch(() => {});
            }
          } else if (removeReceipt) {
            await updateEntryInDb(id, { ...updated, receiptPath: '' });
            if (oldReceiptPath) {
              deleteReceiptImage(oldReceiptPath).catch(() => {});
            }
          } else {
            await updateEntryInDb(id, updated);
          }
        } catch (err) {
          console.error('Failed to update entry in Supabase:', err);
        }
      }
    },
    []
  );

  const deleteEntry = useCallback(async (id: number) => {
    const existing = entriesRef.current.find(e => e.id === id);

    setState(s => ({
      ...s,
      entries: s.entries.filter(e => e.id !== id),
    }));

    if (existing?.receiptLocalKey) {
      deleteLocalReceipt(existing.receiptLocalKey).catch(() => {});
    }

    if (isSupabaseConfigured && supabase) {
      try {
        await deleteEntryFromDb(id);
        if (existing?.receiptPath) {
          deleteReceiptImage(existing.receiptPath).catch(() => {});
        }
      } catch (err) {
        console.error('Failed to delete entry in Supabase:', err);
      }
    }
  }, []);

  const addCategory = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    setState(s => ({
      ...s,
      ...registerCategoryAndParty(s, trimmed),
    }));

    if (isSupabaseConfigured && supabase) {
      try {
        await upsertCategoryInDb(trimmed);
      } catch (err) {
        console.error('Failed to save category to Supabase:', err);
      }
    }
  }, []);

  const deleteCategory = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const k = trimmed.toLowerCase();
    const removedEntries = entriesRef.current.filter(
      e => e.category.trim().toLowerCase() === k
    );

    setState(s => ({
      ...s,
      categories: s.categories.filter(c => c.name.trim().toLowerCase() !== k),
      parties: s.parties.filter(p => p.category.trim().toLowerCase() !== k),
      entries: s.entries.filter(e => e.category.trim().toLowerCase() !== k),
    }));

    removedEntries.forEach(e => {
      if (e.receiptLocalKey) {
        deleteLocalReceipt(e.receiptLocalKey).catch(() => {});
      }
    });

    if (isSupabaseConfigured && supabase) {
      try {
        await deleteCategoryFromDb(trimmed);
        removedEntries.forEach(e => {
          if (e.receiptPath) {
            deleteReceiptImage(e.receiptPath).catch(() => {});
          }
        });
      } catch (err) {
        console.error('Failed to delete category from Supabase:', err);
      }
    }
  }, []);

  const addParty = useCallback(
    async (category: string, name: string, phone = '') => {
      const cleanCategory = category.trim() || DEFAULT_CATEGORY;
      const cleanName = name.trim();
      if (!cleanName) return;

      setState(s => ({
        ...s,
        ...registerCategoryAndParty(s, cleanCategory, cleanName, phone),
      }));

      if (isSupabaseConfigured && supabase) {
        try {
          await upsertPartyInDb(cleanCategory, cleanName, phone);
        } catch (err) {
          console.error('Failed to save party to Supabase:', err);
        }
      }
    },
    []
  );

  const updateParty = useCallback(
    async (
      oldCategory: string,
      oldName: string,
      next: { category: string; name: string; phone?: string }
    ) => {
      const cleanOldCat = oldCategory.trim();
      const cleanOldName = oldName.trim();
      const cleanNextCat = next.category.trim() || DEFAULT_CATEGORY;
      const cleanNextName = next.name.trim();
      const cleanPhone = (next.phone || '').trim();
      if (!cleanOldCat || !cleanOldName || !cleanNextName) return;

      const oldCKey = cleanOldCat.toLowerCase();
      const oldPKey = cleanOldName.toLowerCase();
      const nextCKey = cleanNextCat.toLowerCase();
      const nextPKey = cleanNextName.toLowerCase();

      setState(s => {
        const catExists = s.categories.some(
          c => c.name.trim().toLowerCase() === nextCKey
        );
        const nextCategories = catExists
          ? s.categories
          : [...s.categories, { name: cleanNextCat }];

        let matchedExisting = false;
        const mappedParties = s.parties.map(p => {
          if (
            p.category.trim().toLowerCase() === oldCKey &&
            p.name.trim().toLowerCase() === oldPKey
          ) {
            matchedExisting = true;
            return { category: cleanNextCat, name: cleanNextName, phone: cleanPhone };
          }
          return p;
        });

        const dedupedParties = matchedExisting
          ? mappedParties.filter((p, idx, arr) => {
              const key = `${p.category.trim().toLowerCase()}::${p.name.trim().toLowerCase()}`;
              return (
                arr.findIndex(
                  x =>
                    `${x.category.trim().toLowerCase()}::${x.name.trim().toLowerCase()}` ===
                    key
                ) === idx
              );
            })
          : [
              ...mappedParties.filter(
                p =>
                  !(
                    p.category.trim().toLowerCase() === nextCKey &&
                    p.name.trim().toLowerCase() === nextPKey
                  )
              ),
              { category: cleanNextCat, name: cleanNextName, phone: cleanPhone },
            ];

        const nextEntries = s.entries.map(e => {
          if (
            e.category.trim().toLowerCase() === oldCKey &&
            e.party.trim().toLowerCase() === oldPKey
          ) {
            return { ...e, category: cleanNextCat, party: cleanNextName };
          }
          return e;
        });

        return {
          ...s,
          categories: nextCategories,
          parties: dedupedParties,
          entries: nextEntries,
        };
      });

      if (isSupabaseConfigured && supabase) {
        try {
          await updatePartyInDb(cleanOldCat, cleanOldName, {
            category: cleanNextCat,
            name: cleanNextName,
            phone: cleanPhone,
          });
        } catch (err) {
          console.error('Failed to update party in Supabase:', err);
        }
      }
    },
    []
  );

  const deleteParty = useCallback(async (category: string, name: string) => {
    const cleanCategory = category.trim();
    const cleanName = name.trim();
    if (!cleanCategory || !cleanName) return;

    const cKey = cleanCategory.toLowerCase();
    const pKey = cleanName.toLowerCase();

    const hasTransactions = state.entries.some(
      e =>
        e.category.trim().toLowerCase() === cKey &&
        e.party.trim().toLowerCase() === pKey
    );
    if (hasTransactions) return;

    setState(s => ({
      ...s,
      parties: s.parties.filter(
        p =>
          !(
            p.category.trim().toLowerCase() === cKey &&
            p.name.trim().toLowerCase() === pKey
          )
      ),
    }));

    if (isSupabaseConfigured && supabase) {
      try {
        await deletePartyFromDb(cleanCategory, cleanName);
      } catch (err) {
        console.error('Failed to delete party from Supabase:', err);
      }
    }
  }, [state.entries]);

  return (
    <Ctx.Provider
      value={{
        isLoaded,
        isBackendConnected,
        backendStatus,
        backendError,
        retrySync,
        entries,
        categories,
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
        addCategory,
        deleteCategory,
        addParty,
        updateParty,
        deleteParty,
        allCategoryNames,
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
