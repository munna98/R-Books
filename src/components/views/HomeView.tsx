'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Eye,
  EyeOff,
  Landmark,
  Paperclip,
  Wallet,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import {
  computeReceivablesPayables,
  formatDDMMYYYY,
  getEntryKindLabel,
  inr,
} from '@/lib/store';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import type { StatementFilterState } from '@/lib/statementFilters';
import type { Entry, EntryKind, EntryType } from '@/lib/types';

const RECENT_LIMIT = 10;

export default function HomeView({
  openAdd,
  openEdit,
  onSelectEntry,
  onViewReceipt,
  onOpenGuide,
  onOpenStatement,
}: {
  openAdd: (type: EntryType, category?: string, party?: string, kind?: EntryKind) => void;
  openEdit: (entry: Entry) => void;
  onSelectEntry?: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
  onOpenGuide?: () => void;
  onOpenStatement?: (overrides?: Partial<StatementFilterState>) => void;
}) {
  const {
    entries,
    parties,
    totalBalance,
    totalIn,
    totalOut,
    cashBalance,
    bankBalance,
  } = useKhata();

  const [hideBalances, setHideBalances] = useState(false);

  const { receivable, payable } = useMemo(
    () => computeReceivablesPayables(parties),
    [parties]
  );

  const recentEntries = useMemo(() => {
    return [...entries]
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .slice(0, RECENT_LIMIT);
  }, [entries]);

  const totalFlow = totalIn + totalOut;
  const inSharePct = totalFlow > 0 ? Math.round((totalIn / totalFlow) * 100) : 50;
  const mask = (formatted: string) => (hideBalances ? '₹ •••••' : formatted);

  const handleEntryClick = (entry: Entry) => {
    if (onSelectEntry) {
      onSelectEntry(entry);
    } else {
      openEdit(entry);
    }
  };

  return (
    <div className="p-4 space-y-4">
      {/* Main Available Balance Card */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-[var(--muted-foreground)]">
                Available Balance
              </span>
              <button
                type="button"
                onClick={() => setHideBalances(prev => !prev)}
                aria-label={hideBalances ? 'Show balances' : 'Hide balances'}
                title={hideBalances ? 'Show balances' : 'Hide balances'}
                className="p-1 rounded-md text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
              >
                {hideBalances ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>

            <div
              className="num text-3xl sm:text-[2.2rem] font-bold tracking-tight mt-1"
              style={{ color: totalBalance < 0 ? 'var(--rose)' : 'var(--foreground)' }}
            >
              {mask(`${totalBalance < 0 ? '-' : ''}${inr(totalBalance)}`)}
            </div>
          </div>

          <Badge variant="outline" className="py-1 px-2.5">
            <Wallet size={11} />
            <span>Cash + Bank</span>
          </Badge>
        </div>

        {/* Cash & Bank Tiles */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="text-left rounded-xl px-3 py-2.5 border bg-[var(--background)] border-[var(--border)] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg grid place-items-center shrink-0 bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">
              <Banknote size={15} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                  Cash in Hand
                </span>
              </div>
              <div className="num font-bold text-sm text-[var(--foreground)] truncate mt-0.5">
                {mask(`${cashBalance < 0 ? '-' : ''}${inr(cashBalance)}`)}
              </div>
            </div>
          </div>

          <div className="text-left rounded-xl px-3 py-2.5 border bg-[var(--background)] border-[var(--border)] flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg grid place-items-center shrink-0 bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]">
              <Landmark size={15} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                  Bank / UPI
                </span>
              </div>
              <div className="num font-bold text-sm text-[var(--foreground)] truncate mt-0.5">
                {mask(`${bankBalance < 0 ? '-' : ''}${inr(bankBalance)}`)}
              </div>
            </div>
          </div>
        </div>

        {/* Cashflow Split Bar + Totals */}
        <div className="pt-1 space-y-2">
          <div className="h-1.5 w-full rounded-full bg-[var(--muted)] overflow-hidden flex">
            {totalFlow > 0 ? (
              <>
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${inSharePct}%`, background: 'var(--emerald)' }}
                />
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${100 - inSharePct}%`, background: 'var(--rose)' }}
                />
              </>
            ) : (
              <div className="h-full w-full bg-[var(--border)]" />
            )}
          </div>

          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--emerald)]" />
              <span className="text-[var(--muted-foreground)]">Money IN</span>
              <span className="num font-semibold" style={{ color: 'var(--emerald)' }}>
                {mask(inr(totalIn))}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--rose)]" />
              <span className="text-[var(--muted-foreground)]">Money OUT</span>
              <span className="num font-semibold" style={{ color: 'var(--rose)' }}>
                {mask(inr(totalOut))}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Quick Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => openAdd('in', '', '', 'regular')}
          className="flex items-center justify-center gap-2 py-3 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--emerald-border)] text-[var(--emerald)] font-semibold text-sm shadow-[var(--shadow-xs)] hover:bg-[var(--emerald-soft)] transition-colors focus-ring"
        >
          <span className="w-6 h-6 rounded-lg bg-[var(--emerald-soft)] grid place-items-center">
            <ArrowDownLeft size={15} strokeWidth={2.5} />
          </span>
          <span>Money IN</span>
        </button>

        <button
          type="button"
          onClick={() => openAdd('out', '', '', 'regular')}
          className="flex items-center justify-center gap-2 py-3 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--rose-border)] text-[var(--rose)] font-semibold text-sm shadow-[var(--shadow-xs)] hover:bg-[var(--rose-soft)] transition-colors focus-ring"
        >
          <span className="w-6 h-6 rounded-lg bg-[var(--rose-soft)] grid place-items-center">
            <ArrowUpRight size={15} strokeWidth={2.5} />
          </span>
          <span>Money OUT</span>
        </button>
      </div>

      {/* Empty State when no entries */}
      {entries.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={22} />}
          title="Your passbook is empty"
          description="Record money received (Income or Loan) or paid out (Expense or Loan Given), tagged by group like Home or Business."
          action={
            <div className="flex flex-col sm:flex-row gap-2 w-full max-w-xs">
              <Button
                variant="expense"
                size="md"
                className="flex-1"
                onClick={() => openAdd('out', '', '', 'regular')}
              >
                <ArrowUpRight size={16} />
                First Entry
              </Button>
              {onOpenGuide && (
                <Button variant="outline" size="md" onClick={onOpenGuide}>
                  How it works
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Summary Cards: Loans & Dues only (You'll Get vs You Owe) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenStatement?.({ party: 'all', balanceFilter: 'get' })}
              className="text-left rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-[var(--shadow-xs)] p-3.5 hover:bg-[var(--muted)]/40 transition-colors focus-ring"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[var(--muted-foreground)]">
                  You&apos;ll Get
                </span>
                <span className="w-6 h-6 rounded-lg bg-[var(--emerald-soft)] text-[var(--emerald)] grid place-items-center">
                  <ArrowDownLeft size={14} />
                </span>
              </div>
              <div className="num text-lg font-bold" style={{ color: 'var(--emerald)' }}>
                {mask(inr(receivable))}
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
                Loans owed to you
              </div>
            </button>

            <button
              type="button"
              onClick={() => onOpenStatement?.({ party: 'all', balanceFilter: 'owe' })}
              className="text-left rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-[var(--shadow-xs)] p-3.5 hover:bg-[var(--muted)]/40 transition-colors focus-ring"
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[var(--muted-foreground)]">
                  You Owe
                </span>
                <span className="w-6 h-6 rounded-lg bg-[var(--rose-soft)] text-[var(--rose)] grid place-items-center">
                  <ArrowUpRight size={14} />
                </span>
              </div>
              <div className="num text-lg font-bold" style={{ color: 'var(--rose)' }}>
                {mask(inr(payable))}
              </div>
              <div className="text-[11px] text-[var(--muted-foreground)] mt-0.5 truncate">
                Loans to pay back
              </div>
            </button>
          </div>

          {/* Recent Transactions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-[var(--foreground)]">
                Recent Transactions
              </span>
              <span className="text-[11px] font-medium text-[var(--muted-foreground)]">
                {entries.length > RECENT_LIMIT
                  ? `Latest ${RECENT_LIMIT} of ${entries.length}`
                  : `${recentEntries.length} ${recentEntries.length === 1 ? 'entry' : 'entries'}`}
              </span>
            </div>

            <Card>
              {recentEntries.map((e, idx) => (
                <TransactionRow
                  key={e.id}
                  entry={e}
                  isLast={idx === recentEntries.length - 1}
                  showDate
                  onSelect={handleEntryClick}
                  onViewReceipt={onViewReceipt}
                />
              ))}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function TransactionRow({
  entry: e,
  isLast,
  showDate = false,
  onSelect,
  onViewReceipt,
}: {
  entry: Entry;
  isLast: boolean;
  showDate?: boolean;
  onSelect: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
}) {
  const isIn = e.type === 'in';
  const isDebt = e.kind === 'debt';
  const hasReceipt = hasEntryReceipt(e);
  const kindLabel = getEntryKindLabel(e.type, e.kind);

  return (
    <div
      className={`flex items-center hover:bg-[var(--muted)]/50 transition-colors ${
        isLast ? '' : 'border-b border-[var(--border)]'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(e)}
        className="flex-1 min-w-0 text-left flex items-center gap-3 px-3.5 py-3"
      >
        <div
          className={`w-9 h-9 rounded-xl grid place-items-center shrink-0 ${
            isIn
              ? 'bg-[var(--emerald-soft)] text-[var(--emerald)]'
              : 'bg-[var(--rose-soft)] text-[var(--rose)]'
          }`}
        >
          {isIn ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-sm text-[var(--foreground)] truncate">
              {e.party}
            </span>
            <Badge variant={isDebt ? (isIn ? 'income' : 'expense') : 'secondary'}>
              {kindLabel}
            </Badge>
            {e.category && <Badge variant="accent">{e.category}</Badge>}
            <Badge variant="outline">{e.account}</Badge>
          </div>
          {(showDate || e.note) && (
            <div className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
              {showDate ? formatDDMMYYYY(e.date) : ''}
              {showDate && e.note ? ' · ' : ''}
              {e.note || ''}
            </div>
          )}
        </div>

        <div className="text-right shrink-0 ml-2">
          <div
            className="num font-bold text-sm"
            style={{ color: isIn ? 'var(--emerald)' : 'var(--rose)' }}
          >
            {isIn ? '+' : '-'}
            {inr(e.amount)}
          </div>
          {e.runningBalance !== undefined && (
            <div className="num text-[11px] text-[var(--muted-foreground)] mt-0.5">
              Bal {e.runningBalance < 0 ? '-' : ''}
              {inr(e.runningBalance)}
            </div>
          )}
        </div>
      </button>

      {hasReceipt && onViewReceipt && (
        <button
          type="button"
          onClick={() => onViewReceipt(e)}
          title="View attached receipt"
          aria-label="View attached receipt"
          className="mr-3 p-2 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors shrink-0"
        >
          <Paperclip size={14} />
        </button>
      )}
    </div>
  );
}
