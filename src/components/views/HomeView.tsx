'use client';

import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Eye,
  EyeOff,
  Landmark,
  Paperclip,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { formatDDMMYYYY, inr, isoDate } from '@/lib/store';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import type { Entry, EntryType } from '@/lib/types';

export default function HomeView({
  openAdd,
  openEdit,
  onViewReceipt,
  onOpenGuide,
}: {
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
  onOpenGuide?: () => void;
}) {
  const {
    entries,
    totalBalance,
    totalIn,
    totalOut,
    cashBalance,
    bankBalance,
  } = useKhata();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [accountFilter, setAccountFilter] = useState<'all' | 'Cash' | 'Bank'>('all');
  const [hideBalances, setHideBalances] = useState(false);

  const filtered = entries
    .filter(e => {
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      if (accountFilter !== 'all' && e.account !== accountFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          e.party.toLowerCase().includes(q) ||
          (e.category && e.category.toLowerCase().includes(q)) ||
          (e.note && e.note.toLowerCase().includes(q)) ||
          e.account.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  const totalFlow = totalIn + totalOut;
  const inSharePct = totalFlow > 0 ? Math.round((totalIn / totalFlow) * 100) : 50;
  const mask = (formatted: string) => (hideBalances ? '₹ •••••' : formatted);

  const byDay: Record<string, Entry[]> = {};
  filtered.forEach(e => {
    byDay[e.date] = byDay[e.date] || [];
    byDay[e.date].push(e);
  });
  const sortedDays = Object.keys(byDay).sort((a, b) => b.localeCompare(a));

  const today = isoDate();
  const [ty, tm, td] = today.split('-').map(Number);
  const yesterday = isoDate(new Date(ty, tm - 1, td - 1));

  return (
    <div className="p-4 space-y-4">
      {/* Main Available Balance Card — Clean Shadcn Dashboard Style */}
      <Card className="p-4 sm:p-5 space-y-4">
        {/* Top Row: Label, Privacy Toggle, Account Scope Badge */}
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

        {/* Cash & Bank Interactive Tiles */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setAccountFilter(curr => (curr === 'Cash' ? 'all' : 'Cash'))}
            title="Tap to filter Cash transactions"
            className={`text-left rounded-xl px-3 py-2.5 border transition-all flex items-center gap-2.5 ${
              accountFilter === 'Cash'
                ? 'bg-[var(--accent-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/60'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                accountFilter === 'Cash'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]'
              }`}
            >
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
          </button>

          <button
            type="button"
            onClick={() => setAccountFilter(curr => (curr === 'Bank' ? 'all' : 'Bank'))}
            title="Tap to filter Bank transactions"
            className={`text-left rounded-xl px-3 py-2.5 border transition-all flex items-center gap-2.5 ${
              accountFilter === 'Bank'
                ? 'bg-[var(--accent-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/60'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                accountFilter === 'Bank'
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]'
              }`}
            >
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
          </button>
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
              <span className="text-[var(--muted-foreground)]">Received</span>
              <span className="num font-semibold" style={{ color: 'var(--emerald)' }}>
                {mask(inr(totalIn))}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[var(--rose)]" />
              <span className="text-[var(--muted-foreground)]">Paid</span>
              <span className="num font-semibold" style={{ color: 'var(--rose)' }}>
                {mask(inr(totalOut))}
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Quick Action Buttons — Beginner-Friendly */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => openAdd('in')}
          className="flex items-center justify-center gap-2 py-3 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--emerald-border)] text-[var(--emerald)] font-semibold text-sm shadow-[var(--shadow-xs)] hover:bg-[var(--emerald-soft)] transition-colors focus-ring"
        >
          <span className="w-6 h-6 rounded-lg bg-[var(--emerald-soft)] grid place-items-center">
            <ArrowDownLeft size={15} strokeWidth={2.5} />
          </span>
          <span>Cash IN</span>
        </button>

        <button
          type="button"
          onClick={() => openAdd('out')}
          className="flex items-center justify-center gap-2 py-3 px-3.5 rounded-xl bg-[var(--card)] border border-[var(--rose-border)] text-[var(--rose)] font-semibold text-sm shadow-[var(--shadow-xs)] hover:bg-[var(--rose-soft)] transition-colors focus-ring"
        >
          <span className="w-6 h-6 rounded-lg bg-[var(--rose-soft)] grid place-items-center">
            <ArrowUpRight size={15} strokeWidth={2.5} />
          </span>
          <span>Cash OUT</span>
        </button>
      </div>

      {/* Search & Quick Filter Bar */}
      {entries.length > 0 && (
        <div className="space-y-2">
          <div className="relative flex items-center">
            <Search
              size={15}
              className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
            />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search account, category, or note..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-[var(--card)] border border-[var(--border)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/10 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2.5 p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { v: 'all', label: 'All' },
                  { v: 'in', label: 'Cash IN' },
                  { v: 'out', label: 'Cash OUT' },
                ] as const
              ).map(opt => {
                const active = typeFilter === opt.v;
                return (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setTypeFilter(opt.v)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                        : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {accountFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAccountFilter('all')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--accent-surface)] text-[var(--accent-foreground)] border border-[var(--accent)]/30"
                >
                  <span>{accountFilter}</span>
                  <X size={11} />
                </button>
              )}
            </div>
            <span className="text-xs text-[var(--muted-foreground)] font-medium">
              {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
            </span>
          </div>
        </div>
      )}

      {/* Passbook Feed */}
      {entries.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={22} />}
          title="Your passbook is empty"
          description="Start by logging money you received (Cash IN) or money you spent or paid (Cash OUT)."
          action={
            <div className="flex flex-col sm:flex-row gap-2 w-full max-w-xs">
              <Button variant="income" size="md" className="flex-1" onClick={() => openAdd('in')}>
                <ArrowDownLeft size={16} />
                First Cash IN
              </Button>
              {onOpenGuide && (
                <Button variant="outline" size="md" onClick={onOpenGuide}>
                  How it works
                </Button>
              )}
            </div>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={20} />}
          title="No matching transactions"
          description="Try another search term or clear your active filter."
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setTypeFilter('all');
                setAccountFilter('all');
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {sortedDays.map(day => {
            const dayEntries = byDay[day];
            const dObj = new Date(day + 'T00:00:00');
            const weekday = dObj.toLocaleDateString('en-IN', { weekday: 'short' });
            const formattedDate = formatDDMMYYYY(day);
            const dayLabel =
              day === today
                ? `Today · ${formattedDate}`
                : day === yesterday
                ? `Yesterday · ${formattedDate}`
                : `${formattedDate} · ${weekday}`;

            return (
              <div key={day}>
                <div className="flex items-center justify-between px-1 mb-1.5">
                  <span className="text-xs font-semibold text-[var(--muted-foreground)]">
                    {dayLabel}
                  </span>
                  <span className="text-[11px] text-[var(--muted-foreground)]">
                    {dayEntries.length} {dayEntries.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>

                <Card>
                  {dayEntries.map((e, idx) => {
                    const isIn = e.type === 'in';
                    const isLast = idx === dayEntries.length - 1;
                    const hasReceipt = hasEntryReceipt(e);

                    return (
                      <div
                        key={e.id}
                        className={`flex items-center hover:bg-[var(--muted)]/50 transition-colors ${
                          isLast ? '' : 'border-b border-[var(--border)]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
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
                              {e.category && <Badge variant="accent">{e.category}</Badge>}
                              <Badge variant="outline">{e.account}</Badge>
                            </div>
                            {e.note && (
                              <div className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
                                {e.note}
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
                  })}
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
