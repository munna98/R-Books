'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Cloud, CloudOff, HardDrive, HelpCircle, Moon, RefreshCw, Sun } from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import BottomNav from '@/components/BottomNav';
import HomeView from '@/components/views/HomeView';
import LoansView from '@/components/views/LoansView';
import StatementsView from '@/components/views/StatementsView';
import ReportsView from '@/components/views/ReportsView';
import AddEntrySheet from '@/components/sheets/AddEntrySheet';
import TransactionDetailSheet from '@/components/sheets/TransactionDetailSheet';
import QuickGuideSheet from '@/components/QuickGuideSheet';
import SyncStatusSheet from '@/components/SyncStatusSheet';
import ReceiptViewerModal from '@/components/ReceiptViewerModal';
import type { Entry, EntryType } from '@/lib/types';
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
  const [sheetType, setSheetType] = useState<EntryType>('in');
  const [sheetCategory, setSheetCategory] = useState<string>('');
  const [sheetParty, setSheetParty] = useState<string>('');
  const [editEntry, setEditEntry] = useState<Entry | null>(null);
  const [detailEntry, setDetailEntry] = useState<Entry | null>(null);
  const [receiptEntry, setReceiptEntry] = useState<Entry | null>(null);
  const [statementFilters, setStatementFilters] = useState<StatementFilterState>(() =>
    loadSavedStatementFilters()
  );

  useEffect(() => {
    saveStatementFilters(statementFilters);
  }, [statementFilters]);

  const openStatement = (overrides?: Partial<StatementFilterState>) => {
    const base = createDefaultStatementFilters();
    setStatementFilters({ ...base, ...overrides });
    setView('statements');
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

  const openAdd = (type: EntryType = 'in', category = '', party = '') => {
    setEditEntry(null);
    setSheetType(type);
    setSheetCategory(category);
    setSheetParty(party);
    setSheetOpen(true);
  };

  const openEdit = (entry: Entry) => {
    setEditEntry(entry);
    setSheetType(entry.type);
    setSheetCategory(entry.category);
    setSheetParty(entry.party);
    setSheetOpen(true);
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
              onClick={() => setSyncSheetOpen(true)}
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
            onClick={() => setGuideOpen(true)}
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
            onSelectEntry={setDetailEntry}
            onViewReceipt={setReceiptEntry}
            onOpenGuide={() => setGuideOpen(true)}
          />
        )}
        {view === 'loans' && (
          <LoansView
            openAdd={openAdd}
            openEdit={openEdit}
            onViewReceipt={setReceiptEntry}
            onOpenStatement={(category, party) =>
              openStatement({
                preset: 'all',
                categories: category ? [category] : [],
                party: party || 'all',
                partyCategory: party && category ? category : '',
              })
            }
          />
        )}
        {view === 'statements' && (
          <StatementsView
            filters={statementFilters}
            onChangeFilters={setStatementFilters}
            openEdit={openEdit}
            onViewReceipt={setReceiptEntry}
          />
        )}
        {view === 'reports' && <ReportsView />}
      </main>

      {/* Unified Bottom Nav */}
      <BottomNav
        view={view}
        setView={setView}
        onFab={() => openAdd('in')}
      />

      {/* Unified Entry Sheet (Cash IN / Cash OUT) */}
      <AddEntrySheet
        open={sheetOpen}
        initialType={sheetType}
        initialCategory={sheetCategory}
        initialParty={sheetParty}
        editEntry={editEntry}
        onClose={() => setSheetOpen(false)}
      />

      {/* Beginner Quick Guide Sheet */}
      <QuickGuideSheet open={guideOpen} onClose={() => setGuideOpen(false)} />

      {/* Supabase Sync Status & Diagnostics Sheet */}
      <SyncStatusSheet open={syncSheetOpen} onClose={() => setSyncSheetOpen(false)} />

      {/* Transaction Detail Sheet */}
      <TransactionDetailSheet
        entry={detailEntry}
        onClose={() => setDetailEntry(null)}
        onEdit={openEdit}
        onViewReceipt={setReceiptEntry}
        onViewStatement={(category, party) =>
          openStatement({
            preset: 'all',
            categories: category ? [category] : [],
            party: party || 'all',
            partyCategory: party && category ? category : '',
          })
        }
      />

      {/* Receipt Image Lightbox Modal */}
      <ReceiptViewerModal entry={receiptEntry} onClose={() => setReceiptEntry(null)} />
    </div>
  );
}
