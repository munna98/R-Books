'use client';

import { useState } from 'react';
import { useKhata } from '@/context/KhataContext';
import BottomNav from '@/components/BottomNav';
import HomeView from '@/components/views/HomeView';
import LoansView from '@/components/views/LoansView';
import StatementsView from '@/components/views/StatementsView';
import ReportsView from '@/components/views/ReportsView';
import AddEntrySheet from '@/components/sheets/AddEntrySheet';
import type { Entry, EntryType } from '@/lib/types';

export type View = 'home' | 'loans' | 'statements' | 'reports';

export default function App() {
  const { isLoaded } = useKhata();
  const [view, setView] = useState<View>('home');

  // Unified Entry Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetType, setSheetType] = useState<EntryType>('in');
  const [sheetParty, setSheetParty] = useState<string>('');
  const [sheetSubAccount, setSheetSubAccount] = useState<string>('');
  const [editEntry, setEditEntry] = useState<Entry | null>(null);

  const openAdd = (type: EntryType = 'in', party = '', subAccount = '') => {
    setEditEntry(null);
    setSheetType(type);
    setSheetParty(party);
    setSheetSubAccount(subAccount);
    setSheetOpen(true);
  };

  const openEdit = (entry: Entry) => {
    setEditEntry(entry);
    setSheetType(entry.type);
    setSheetParty(entry.party);
    setSheetSubAccount(entry.subAccount || '');
    setSheetOpen(true);
  };

  if (!isLoaded) {
    return (
      <div
        style={{
          maxWidth: 480,
          margin: '0 auto',
          height: '100dvh',
          background: 'var(--bg)',
        }}
      />
    );
  }

  return (
    <div
      style={{
        maxWidth: 480,
        margin: '0 auto',
        height: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: 'var(--bg)',
      }}
    >
      {/* Main scrollable area */}
      <main
        style={{
          flex: 1,
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          padding: '0 0 84px',
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        {view === 'home' && <HomeView openAdd={openAdd} openEdit={openEdit} />}
        {view === 'loans' && <LoansView openAdd={openAdd} openEdit={openEdit} />}
        {view === 'statements' && <StatementsView openEdit={openEdit} />}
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
        initialParty={sheetParty}
        initialSubAccount={sheetSubAccount}
        editEntry={editEntry}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
