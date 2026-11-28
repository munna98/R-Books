'use client';

import { useState } from 'react';
import { useKhata } from '@/context/KhataContext';
import BottomNav from '@/components/BottomNav';
import HomeView from '@/components/views/HomeView';
import ReportsView from '@/components/views/ReportsView';
import LoansView from '@/components/views/LoansView';
import ManageView from '@/components/views/ManageView';
import AddEntrySheet from '@/components/sheets/AddEntrySheet';
import AddLoanSheet from '@/components/sheets/AddLoanSheet';
import ManageItemSheet from '@/components/sheets/ManageItemSheet';
import type { Loan, Transaction } from '@/lib/types';

export type View = 'home' | 'reports' | 'loans' | 'manage';

export default function App() {
  const { isLoaded } = useKhata();
  const [view, setView] = useState<View>('home');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [addSheetKind, setAddSheetKind] = useState<'in' | 'out'>('in');
  const [editTx, setEditTx] = useState<Transaction | null>(null);

  const [loanSheetState, setLoanSheetState] = useState<{
    open: boolean;
    kind?: 'gave' | 'took' | 'got' | 'paid';
    person?: string;
    amount?: number;
    editLoan?: Loan | null;
  }>({ open: false });
  const [manageSheet, setManageSheet] = useState<{
    open: boolean;
    kind?: 'cat' | 'person';
    id?: string;
  }>({ open: false });

  const openAdd = (k: 'in' | 'out' = 'in') => {
    setEditTx(null);
    setAddSheetKind(k);
    setAddSheetOpen(true);
  };

  const openEditTx = (t: Transaction) => {
    setEditTx(t);
    setAddSheetKind(t.k);
    setAddSheetOpen(true);
  };

  const openLoan = (kind: 'gave' | 'took' | 'got' | 'paid' = 'gave', person = '', amount?: number) =>
    setLoanSheetState({ open: true, kind, person, amount, editLoan: null });

  const openEditLoan = (l: Loan) =>
    setLoanSheetState({ open: true, kind: l.k, person: l.p, amount: l.a, editLoan: l });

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
          padding: '0 0 96px',
          paddingTop: 'env(safe-area-inset-top, 0px)',
        }}
      >
        {view === 'home' && <HomeView openAdd={openAdd} openEdit={openEditTx} />}
        {view === 'reports' && <ReportsView />}
        {view === 'loans' && <LoansView openLoan={openLoan} openEditLoan={openEditLoan} />}
        {view === 'manage' && (
          <ManageView
            openSheet={(kind, id) => setManageSheet({ open: true, kind, id })}
          />
        )}
      </main>

      <BottomNav view={view} setView={setView} onFab={() => openAdd()} />

      {/* Sheets */}
      <AddEntrySheet
        open={addSheetOpen}
        initialKind={addSheetKind}
        editTx={editTx}
        onClose={() => { setAddSheetOpen(false); setEditTx(null); }}
      />
      <AddLoanSheet
        open={loanSheetState.open}
        initialKind={loanSheetState.kind}
        initialPerson={loanSheetState.person}
        initialAmount={loanSheetState.amount}
        editLoan={loanSheetState.editLoan}
        onClose={() => setLoanSheetState({ open: false, editLoan: null })}
      />
      <ManageItemSheet
        open={manageSheet.open}
        kind={manageSheet.kind}
        editId={manageSheet.id}
        onClose={() => setManageSheet({ open: false })}
      />
    </div>
  );
}
