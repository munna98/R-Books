'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Cloud, CloudOff, HardDrive, HelpCircle, Moon, RefreshCw, Sun } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import BottomNav from '@/components/BottomNav';
import HomeView from '@/components/views/HomeView';
import LoansView from '@/components/views/LoansView';
import StatementsView from '@/components/views/StatementsView';
import ReportsView from '@/components/views/ReportsView';
import AddEntryPage from '@/components/pages/AddEntryPage';
import TransactionDetailPage from '@/components/pages/TransactionDetailPage';
import QuickGuidePage from '@/components/QuickGuidePage';
import SyncStatusPage from '@/components/SyncStatusPage';
import ReceiptViewerPage from '@/components/ReceiptViewerPage';
import type { Entry, EntryKind, EntryType } from '@/lib/types';
import {
  createDefaultStatementFilters,
  loadSavedStatementFilters,
  saveStatementFilters,
  type StatementFilterState,
} from '@/lib/statementFilters';

export type View = 'home' | 'loans' | 'statements' | 'reports';

const THEME_EVENT = 'rbooks-theme-change';

function subscribeTheme(callback: () => void) {
  const media = window.matchMedia?.('(prefers-color-scheme: dark)');
  window.addEventListener(THEME_EVENT, callback);
  media?.addEventListener('change', callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    media?.removeEventListener('change', callback);
  };
}

function getThemeSnapshot(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem('rbooks-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export default function App() {
  const { isLoaded, backendStatus } = useKhata();
  const [view, setView] = useState<View>('home');
  const [guideOpen, setGuideOpen] = useState(false);
  const [syncSheetOpen, setSyncSheetOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const theme = useSyncExternalStore<'light' | 'dark'>(
    subscribeTheme,
    getThemeSnapshot,
    () => 'light'
  );

  // Unified Entry Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetType, setSheetType] = useState<EntryType>('out');
  const [sheetKind, setSheetKind] = useState<EntryKind>('regular');
  const [sheetCategory, setSheetCategory] = useState<string>('');
  const [sheetParty, setSheetParty] = useState<string>('');
  const [editEntry, setEditEntry] = useState<Entry | null>(null);
  const [detailEntry, setDetailEntry] = useState<Entry | null>(null);
  const [receiptEntry, setReceiptEntry] = useState<Entry | null>(null);
  const [statementFilters, setStatementFilters] = useState<StatementFilterState>(() =>
    loadSavedStatementFilters()
  );

  // Keep Android/WebView system back inside the app. Each tab or overlay pushes
  // a lightweight history entry; popstate restores the previous UI state.
  const navigationRef = useRef({
    view: 'home' as View,
    guideOpen: false,
    syncSheetOpen: false,
    sheetOpen: false,
    detailEntry: null as Entry | null,
    receiptEntry: null as Entry | null,
  });
  const backStackRef = useRef<Array<typeof navigationRef.current>>([]);

  const navigate = useCallback((next: Partial<typeof navigationRef.current>) => {
    const current = navigationRef.current;
    backStackRef.current.push({ ...current });
    window.history.pushState({ rBooksNavigation: true }, '', window.location.href);
    navigationRef.current = { ...current, ...next };
    setView(navigationRef.current.view);
    setGuideOpen(navigationRef.current.guideOpen);
    setSyncSheetOpen(navigationRef.current.syncSheetOpen);
    setSheetOpen(navigationRef.current.sheetOpen);
    setDetailEntry(navigationRef.current.detailEntry);
    setReceiptEntry(navigationRef.current.receiptEntry);
  }, []);

  const closeTopLayer = useCallback(() => {
    const current = navigationRef.current;
    if (current.receiptEntry) navigate({ receiptEntry: null });
    else if (current.detailEntry) navigate({ detailEntry: null });
    else if (current.sheetOpen) navigate({ sheetOpen: false });
    else if (current.guideOpen) navigate({ guideOpen: false });
    else if (current.syncSheetOpen) navigate({ syncSheetOpen: false });
    else if (current.view !== 'home') navigate({ view: 'home' });
    else window.history.pushState({ rBooksNavigation: true }, '', window.location.href);
  }, [navigate]);

  useEffect(() => {
    const handlePopState = () => {
      const previous = backStackRef.current.pop();
      if (previous) {
        navigationRef.current = previous;
        setView(previous.view);
        setGuideOpen(previous.guideOpen);
        setSyncSheetOpen(previous.syncSheetOpen);
        setSheetOpen(previous.sheetOpen);
        setDetailEntry(previous.detailEntry);
        setReceiptEntry(previous.receiptEntry);
      } else {
        closeTopLayer();
      }
    };

    // Seed a protected in-app history entry for Android system back.
    window.history.replaceState({ rBooksNavigation: true }, '', window.location.href);
    window.history.pushState({ rBooksNavigation: true }, '', window.location.href);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [closeTopLayer]);

  const closeGuide = useCallback(() => navigate({ guideOpen: false }), [navigate]);
  const closeSyncSheet = useCallback(() => navigate({ syncSheetOpen: false }), [navigate]);
  const closeEntrySheet = useCallback(() => navigate({ sheetOpen: false }), [navigate]);
  const closeDetail = useCallback(() => navigate({ detailEntry: null }), [navigate]);
  const closeReceipt = useCallback(() => navigate({ receiptEntry: null }), [navigate]);
  const openGuide = useCallback(() => navigate({ guideOpen: true }), [navigate]);
  const openSyncSheet = useCallback(() => navigate({ syncSheetOpen: true }), [navigate]);

  useEffect(() => {
    saveStatementFilters(statementFilters);
  }, [statementFilters]);

  const openStatement = (overrides?: Partial<StatementFilterState>) => {
    const base = createDefaultStatementFilters();
    setStatementFilters({ ...base, ...overrides });
    navigate({ view: 'statements' });
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem('rbooks-theme');
      if (saved === 'dark' || saved === 'light') {
        document.documentElement.setAttribute('data-theme', saved);
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('rbooks-theme', next);
    } catch {}
    document.documentElement.setAttribute('data-theme', next);
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  const openAdd = (
    type: EntryType = 'out',
    category = '',
    party = '',
    kind: EntryKind = 'regular'
  ) => {
    setEditEntry(null);
    setSheetType(type);
    setSheetKind(kind);
    setSheetCategory(category);
    setSheetParty(party);
    navigate({ sheetOpen: true });
  };

  const openEdit = (entry: Entry) => {
    setEditEntry(entry);
    setSheetType(entry.type);
    setSheetKind(entry.kind === 'debt' ? 'debt' : 'regular');
    setSheetCategory(entry.category);
    setSheetParty(entry.party);
    navigate({ sheetOpen: true });
  };

  if (!isLoaded) {
    return (
      <div className="max-w-[500px] mx-auto h-dvh bg-[var(--background)] md:border-x md:border-[var(--border)] p-4 flex flex-col gap-4">
        <div className="h-10 w-36 rounded-xl bg-[var(--muted)] animate-pulse" />
        <div className="h-44 w-full rounded-2xl bg-[var(--muted)] animate-pulse" />
        <div className="h-11 w-full rounded-xl bg-[var(--muted)] animate-pulse" />
        <div className="h-28 w-full rounded-2xl bg-[var(--muted)] animate-pulse" />
        <div className="h-28 w-full rounded-2xl bg-[var(--muted)] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-[500px] mx-auto h-dvh overflow-hidden flex flex-col relative bg-[var(--background)] md:border-x md:border-[var(--border)]">
      {/* Modern App Top Bar */}
      <header
        className="sticky top-0 z-20 bg-[var(--background)]/85 backdrop-blur-md border-b border-[var(--border)] px-4 py-2.5 flex items-center justify-between"
        style={{ paddingTop: 'calc(10px + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[var(--primary)] text-[var(--primary-foreground)] grid place-items-center font-bold text-sm tracking-tight shadow-[var(--shadow-xs)]">
            R
          </div>
          <div>
            <div className="font-bold text-sm leading-tight text-[var(--foreground)] tracking-tight">
              R Books
            </div>
            <button
              type="button"
              onClick={openSyncSheet}
              className="flex items-center gap-1 text-[10px] text-[var(--muted-foreground)] hover:text-[var(--foreground)] font-medium transition-colors"
              title="View Supabase sync status"
            >
              {backendStatus === 'connected' ? (
                <>
                  <Cloud size={10} className="text-[var(--emerald)]" />
                  <span>Cloud synced</span>
                </>
              ) : backendStatus === 'connecting' ? (
                <>
                  <RefreshCw size={10} className="animate-spin text-[var(--accent-foreground)]" />
                  <span>Syncing...</span>
                </>
              ) : backendStatus === 'error' ? (
                <>
                  <CloudOff size={10} className="text-[var(--rose)]" />
                  <span className="text-[var(--rose)] font-semibold">Sync error · Tap for details</span>
                </>
              ) : (
                <>
                  <HardDrive size={10} />
                  <span>Saved on device</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openGuide}
            aria-label="How to use R Books"
            title="How to use R Books"
            className="h-8 px-2.5 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors inline-flex items-center gap-1 text-xs font-medium focus-ring"
          >
            <HelpCircle size={14} />
            <span>Guide</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title="Toggle light or dark mode"
            className="w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors grid place-items-center focus-ring"
          >
            {mounted && theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>

      {/* Main scrollable area */}
      <main className="flex-1 overflow-y-auto overscroll-contain pb-6">
        {view === 'home' && (
          <HomeView
            openAdd={openAdd}
            openEdit={openEdit}
            onSelectEntry={entry => navigate({ detailEntry: entry })}
            onViewReceipt={entry => navigate({ receiptEntry: entry })}
            onOpenGuide={openGuide}
            onOpenStatement={openStatement}
          />
        )}
        {view === 'loans' && (
          <LoansView
            openAdd={openAdd}
            openEdit={openEdit}
            onViewReceipt={entry => navigate({ receiptEntry: entry })}
            onOpenStatement={(category, party) =>
              openStatement({
                preset: 'all',
                categories: category ? [category] : [],
                party: party || 'all',
              })
            }
          />
        )}
        {view === 'statements' && (
          <StatementsView
            filters={statementFilters}
            onChangeFilters={setStatementFilters}
            openEdit={openEdit}
            onViewReceipt={entry => navigate({ receiptEntry: entry })}
          />
        )}
        {view === 'reports' && <ReportsView />}
      </main>

      {/* Unified Bottom Nav */}
      <BottomNav
        view={view}
        setView={nextView => navigate({ view: nextView })}
        onFab={() => openAdd('out', '', '', 'regular')}
      />

      {/* Unified Entry Page (Money IN / Money OUT) */}
      <AddEntryPage
        open={sheetOpen}
        initialType={sheetType}
        initialKind={sheetKind}
        initialCategory={sheetCategory}
        initialParty={sheetParty}
        editEntry={editEntry}
        onClose={closeEntrySheet}
      />

      {/* Beginner Quick Guide Page */}
      <QuickGuidePage open={guideOpen} onClose={closeGuide} />

      {/* Supabase Sync Status & Diagnostics Page */}
      <SyncStatusPage open={syncSheetOpen} onClose={closeSyncSheet} />

      {/* Transaction Detail Page */}
      <TransactionDetailPage
        entry={detailEntry}
        onClose={closeDetail}
        onEdit={openEdit}
        onViewReceipt={entry => navigate({ receiptEntry: entry })}
        onViewStatement={party =>
          openStatement({
            preset: 'all',
            categories: [],
            party: party || 'all',
          })
        }
      />

      {/* Receipt Image Viewer Page */}
      <ReceiptViewerPage entry={receiptEntry} onClose={closeReceipt} />
    </div>
  );
}
