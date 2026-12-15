'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  ChevronRight,
  Eye,
  EyeOff,
  Landmark,
  LayoutGrid,
  List,
  Paperclip,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { DEFAULT_CATEGORY, formatDDMMYYYY, inr, isoDate, r2 } from '@/lib/store';
import { Badge, Button, Card, EmptyState, Seg } from '@/components/ui';
import type { Entry, EntryType } from '@/lib/types';

type DashboardTab = 'summary' | 'details';
type SummaryPeriod = 'today' | 'week' | 'month' | 'all';
type BreakdownMode = 'category' | 'party';

const PERIOD_LABELS: Record<SummaryPeriod, string> = {
  today: 'Today',
  week: '7 Days',
  month: 'This Month',
  all: 'All Time',
};

function matchesPeriod(
  dateStr: string,
  p: SummaryPeriod,
  today: string,
  weekStart: string,
  currentMonth: string
) {
  if (p === 'today') return dateStr === today;
  if (p === 'week') return dateStr >= weekStart && dateStr <= today;
  if (p === 'month') return dateStr.startsWith(currentMonth);
  return true;
}

export default function HomeView({
  openAdd,
  openEdit,
  onSelectEntry,
  onViewReceipt,
  onOpenGuide,
}: {
  openAdd: (type: EntryType, category?: string, party?: string) => void;
  openEdit: (entry: Entry) => void;
  onSelectEntry?: (entry: Entry) => void;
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

  const [dashboardTab, setDashboardTab] = useState<DashboardTab>('summary');
  const [period, setPeriod] = useState<SummaryPeriod>('month');
  const [breakdownMode, setBreakdownMode] = useState<BreakdownMode>('category');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [accountFilter, setAccountFilter] = useState<'all' | 'Cash' | 'Bank'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [partyFilter, setPartyFilter] = useState<string>('all');
  const [detailPeriodFilter, setDetailPeriodFilter] = useState<SummaryPeriod>('all');
  const [hideBalances, setHideBalances] = useState(false);

  const today = isoDate();
  const [ty, tm, td] = today.split('-').map(Number);
  const yesterday = isoDate(new Date(ty, tm - 1, td - 1));
  const weekStart = isoDate(new Date(ty, tm - 1, td - 6));
  const currentMonth = today.slice(0, 7);

  // Summary computations for selected period
  const summaryStats = useMemo(() => {
    const scoped = entries.filter(e =>
      matchesPeriod(e.date, period, today, weekStart, currentMonth)
    );
    let periodIn = 0;
    let periodOut = 0;
    let inCount = 0;
    let outCount = 0;
    let cashIn = 0;
    let cashOut = 0;
    let cashCount = 0;
    let bankIn = 0;
    let bankOut = 0;
    let bankCount = 0;

    const byCategory: Record<
      string,
      { name: string; totalIn: number; totalOut: number; count: number; volume: number }
    > = {};
    const byParty: Record<
      string,
      { name: string; category: string; totalIn: number; totalOut: number; count: number; volume: number }
    > = {};

    for (const e of scoped) {
      if (e.type === 'in') {
        periodIn += e.amount;
        inCount += 1;
      } else {
        periodOut += e.amount;
        outCount += 1;
      }

      if (e.account === 'Bank') {
        bankCount += 1;
        if (e.type === 'in') bankIn += e.amount;
        else bankOut += e.amount;
      } else {
        cashCount += 1;
        if (e.type === 'in') cashIn += e.amount;
        else cashOut += e.amount;
      }

      const catName = (e.category || DEFAULT_CATEGORY).trim();
      if (!byCategory[catName]) {
        byCategory[catName] = { name: catName, totalIn: 0, totalOut: 0, count: 0, volume: 0 };
      }
      if (e.type === 'in') byCategory[catName].totalIn = r2(byCategory[catName].totalIn + e.amount);
      else byCategory[catName].totalOut = r2(byCategory[catName].totalOut + e.amount);
      byCategory[catName].count += 1;
      byCategory[catName].volume = r2(byCategory[catName].volume + e.amount);

      const partyName = (e.party || 'General').trim();
      const pKey = `${catName.toLowerCase()}::${partyName.toLowerCase()}`;
      if (!byParty[pKey]) {
        byParty[pKey] = {
          name: partyName,
          category: catName,
          totalIn: 0,
          totalOut: 0,
          count: 0,
          volume: 0,
        };
      }
      if (e.type === 'in') byParty[pKey].totalIn = r2(byParty[pKey].totalIn + e.amount);
      else byParty[pKey].totalOut = r2(byParty[pKey].totalOut + e.amount);
      byParty[pKey].count += 1;
      byParty[pKey].volume = r2(byParty[pKey].volume + e.amount);
    }

    const categories = Object.values(byCategory).sort((a, b) => b.volume - a.volume);
    const parties = Object.values(byParty).sort((a, b) => b.volume - a.volume);
    const recent = [...scoped]
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
      .slice(0, 5);

    return {
      count: scoped.length,
      totalIn: r2(periodIn),
      totalOut: r2(periodOut),
      net: r2(periodIn - periodOut),
      inCount,
      outCount,
      cashIn: r2(cashIn),
      cashOut: r2(cashOut),
      cashCount,
      bankIn: r2(bankIn),
      bankOut: r2(bankOut),
      bankCount,
      categories,
      parties,
      recent,
    };
  }, [entries, period, today, weekStart, currentMonth]);

  const filtered = useMemo(() => {
    return entries
      .filter(e => {
        if (!matchesPeriod(e.date, detailPeriodFilter, today, weekStart, currentMonth)) {
          return false;
        }
        if (typeFilter !== 'all' && e.type !== typeFilter) return false;
        if (accountFilter !== 'all' && e.account !== accountFilter) return false;
        if (
          categoryFilter !== 'all' &&
          (e.category || DEFAULT_CATEGORY).trim() !== categoryFilter
        ) {
          return false;
        }
        if (partyFilter !== 'all' && e.party.trim() !== partyFilter) {
          return false;
        }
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
  }, [
    entries,
    detailPeriodFilter,
    typeFilter,
    accountFilter,
    categoryFilter,
    partyFilter,
    search,
    today,
    weekStart,
    currentMonth,
  ]);

  const totalFlow = totalIn + totalOut;
  const inSharePct = totalFlow > 0 ? Math.round((totalIn / totalFlow) * 100) : 50;
  const mask = (formatted: string) => (hideBalances ? '₹ •••••' : formatted);

  const byDay: Record<string, Entry[]> = {};
  filtered.forEach(e => {
    byDay[e.date] = byDay[e.date] || [];
    byDay[e.date].push(e);
  });
  const sortedDays = Object.keys(byDay).sort((a, b) => b.localeCompare(a));

  const openDetailsWith = (opts?: {
    period?: SummaryPeriod;
    account?: 'all' | 'Cash' | 'Bank';
    category?: string;
    party?: string;
    type?: 'all' | 'in' | 'out';
  }) => {
    setDetailPeriodFilter(opts?.period ?? 'all');
    setAccountFilter(opts?.account ?? 'all');
    setCategoryFilter(opts?.category ?? 'all');
    setPartyFilter(opts?.party ?? 'all');
    setTypeFilter(opts?.type ?? 'all');
    setDashboardTab('details');
  };

  const resetDetailFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setAccountFilter('all');
    setCategoryFilter('all');
    setPartyFilter('all');
    setDetailPeriodFilter('all');
  };

  const handleEntryClick = (entry: Entry) => {
    if (onSelectEntry) {
      onSelectEntry(entry);
    } else {
      openEdit(entry);
    }
  };

  const maxCatVolume = Math.max(1, ...summaryStats.categories.map(c => c.volume));
  const maxPartyVolume = Math.max(1, ...summaryStats.parties.map(p => p.volume));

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
            onClick={() => {
              const next = accountFilter === 'Cash' && dashboardTab === 'details' ? 'all' : 'Cash';
              openDetailsWith({ account: next, period: next === 'all' ? 'all' : period });
            }}
            title="Tap to view Cash transaction details"
            className={`text-left rounded-xl px-3 py-2.5 border transition-all flex items-center gap-2.5 ${
              accountFilter === 'Cash' && dashboardTab === 'details'
                ? 'bg-[var(--accent-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/60'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                accountFilter === 'Cash' && dashboardTab === 'details'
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
            onClick={() => {
              const next = accountFilter === 'Bank' && dashboardTab === 'details' ? 'all' : 'Bank';
              openDetailsWith({ account: next, period: next === 'all' ? 'all' : period });
            }}
            title="Tap to view Bank transaction details"
            className={`text-left rounded-xl px-3 py-2.5 border transition-all flex items-center gap-2.5 ${
              accountFilter === 'Bank' && dashboardTab === 'details'
                ? 'bg-[var(--accent-surface)] border-[var(--accent)] ring-1 ring-[var(--accent)]/30'
                : 'bg-[var(--background)] border-[var(--border)] hover:bg-[var(--muted)]/60'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                accountFilter === 'Bank' && dashboardTab === 'details'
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

      {/* Quick Action Buttons */}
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

      {/* Empty State when no entries */}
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
      ) : (
        <>
          {/* Dashboard Mode Switch: Summary vs Details */}
          <Seg
            value={dashboardTab}
            onChange={setDashboardTab}
            options={[
              { v: 'summary', label: 'Summary', icon: <LayoutGrid size={14} /> },
              {
                v: 'details',
                label: `Details (${entries.length})`,
                icon: <List size={14} />,
              },
            ]}
          />

          {dashboardTab === 'summary' ? (
            <div className="space-y-4">
              {/* Period Filter Pills */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
                  {(['today', 'week', 'month', 'all'] as const).map(p => {
                    const active = period === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPeriod(p)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                          active
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                            : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        {PERIOD_LABELS[p]}
                      </button>
                    );
                  })}
                </div>

                <span className="text-xs text-[var(--muted-foreground)] font-medium shrink-0">
                  {summaryStats.count} {summaryStats.count === 1 ? 'tx' : 'txs'}
                </span>
              </div>

              {/* Period Transaction Summary Card */}
              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--foreground)] m-0">
                      Transaction Summary
                    </h2>
                    <p className="text-[11px] text-[var(--muted-foreground)] m-0">
                      {PERIOD_LABELS[period]} overview
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDetailsWith({ period })}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
                  >
                    <span>View Details</span>
                    <ChevronRight size={14} />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <button
                    type="button"
                    onClick={() => openDetailsWith({ period, type: 'in' })}
                    className="rounded-xl p-2.5 bg-[var(--emerald-soft)]/60 border border-[var(--emerald-border)] hover:bg-[var(--emerald-soft)] transition-colors"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Cash IN
                    </div>
                    <div
                      className="num font-bold text-sm sm:text-base mt-0.5 truncate"
                      style={{ color: 'var(--emerald)' }}
                    >
                      {mask(inr(summaryStats.totalIn))}
                    </div>
                    <div className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                      {summaryStats.inCount} {summaryStats.inCount === 1 ? 'entry' : 'entries'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDetailsWith({ period, type: 'out' })}
                    className="rounded-xl p-2.5 bg-[var(--rose-soft)]/60 border border-[var(--rose-border)] hover:bg-[var(--rose-soft)] transition-colors"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Cash OUT
                    </div>
                    <div
                      className="num font-bold text-sm sm:text-base mt-0.5 truncate"
                      style={{ color: 'var(--rose)' }}
                    >
                      {mask(inr(summaryStats.totalOut))}
                    </div>
                    <div className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                      {summaryStats.outCount} {summaryStats.outCount === 1 ? 'entry' : 'entries'}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openDetailsWith({ period })}
                    className="rounded-xl p-2.5 bg-[var(--muted)]/70 border border-[var(--border)] hover:bg-[var(--muted)] transition-colors"
                  >
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                      Net Flow
                    </div>
                    <div
                      className="num font-bold text-sm sm:text-base mt-0.5 truncate"
                      style={{
                        color: summaryStats.net >= 0 ? 'var(--emerald)' : 'var(--rose)',
                      }}
                    >
                      {mask(`${summaryStats.net < 0 ? '-' : '+'}${inr(summaryStats.net)}`)}
                    </div>
                    <div className="text-[10px] text-[var(--muted-foreground)] mt-0.5">
                      {summaryStats.count} total
                    </div>
                  </button>
                </div>

                {/* Cash vs Bank Breakdown for Period */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openDetailsWith({ period, account: 'Cash' })}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)]/60 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--foreground)]">
                        <Banknote size={12} />
                        <span>Cash</span>
                        <span className="text-[10px] font-normal text-[var(--muted-foreground)]">
                          ({summaryStats.cashCount})
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--muted-foreground)] truncate mt-0.5">
                        <span style={{ color: 'var(--emerald)' }}>+{mask(inr(summaryStats.cashIn))}</span>
                        {' · '}
                        <span style={{ color: 'var(--rose)' }}>-{mask(inr(summaryStats.cashOut))}</span>
                      </div>
                    </div>
                    <ChevronRight size={14} className="text-[var(--muted-foreground)] shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openDetailsWith({ period, account: 'Bank' })}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)]/60 transition-colors text-left"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--foreground)]">
                        <Landmark size={12} />
                        <span>Bank / UPI</span>
                        <span className="text-[10px] font-normal text-[var(--muted-foreground)]">
                          ({summaryStats.bankCount})
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--muted-foreground)] truncate mt-0.5">
                        <span style={{ color: 'var(--emerald)' }}>+{mask(inr(summaryStats.bankIn))}</span>
                        {' · '}
                        <span style={{ color: 'var(--rose)' }}>-{mask(inr(summaryStats.bankOut))}</span>
                      </div>
                    </div>
                    <ChevronRight size={14} className="text-[var(--muted-foreground)] shrink-0" />
                  </button>
                </div>
              </Card>

              {/* Category / Party Summary Breakdown with Drill-down to Details */}
              <Card className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--foreground)] m-0">
                      {breakdownMode === 'category' ? 'Category Summary' : 'Party Summary'}
                    </h3>
                    <p className="text-[11px] text-[var(--muted-foreground)] m-0">
                      Tap any row for transaction details
                    </p>
                  </div>

                  <div className="inline-flex bg-[var(--muted)] border border-[var(--border)] rounded-lg p-0.5">
                    {(['category', 'party'] as const).map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setBreakdownMode(m)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                          breakdownMode === m
                            ? 'bg-[var(--card)] text-[var(--foreground)] shadow-[var(--shadow-xs)]'
                            : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        {m === 'category' ? 'Category' : 'Party'}
                      </button>
                    ))}
                  </div>
                </div>

                {summaryStats.count === 0 ? (
                  <div className="py-6 text-center text-xs text-[var(--muted-foreground)]">
                    No transactions recorded for {PERIOD_LABELS[period].toLowerCase()}.
                  </div>
                ) : breakdownMode === 'category' ? (
                  <div className="space-y-2">
                    {summaryStats.categories.slice(0, 6).map(cat => {
                      const pct = Math.max(4, Math.round((cat.volume / maxCatVolume) * 100));
                      const net = r2(cat.totalIn - cat.totalOut);
                      return (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => openDetailsWith({ period, category: cat.name })}
                          className="w-full text-left p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)]/50 transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-semibold text-xs text-[var(--foreground)] truncate">
                                {cat.name}
                              </span>
                              <Badge variant="secondary">
                                {cat.count} {cat.count === 1 ? 'tx' : 'txs'}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className="num text-xs font-bold"
                                style={{ color: net >= 0 ? 'var(--emerald)' : 'var(--rose)' }}
                              >
                                {mask(`${net < 0 ? '-' : '+'}${inr(net)}`)}
                              </span>
                              <ChevronRight size={14} className="text-[var(--muted-foreground)]" />
                            </div>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-[var(--muted)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                            <span>
                              In: <strong style={{ color: 'var(--emerald)' }}>{mask(inr(cat.totalIn))}</strong>
                            </span>
                            <span>
                              Out: <strong style={{ color: 'var(--rose)' }}>{mask(inr(cat.totalOut))}</strong>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {summaryStats.parties.slice(0, 6).map(party => {
                      const pct = Math.max(4, Math.round((party.volume / maxPartyVolume) * 100));
                      const net = r2(party.totalIn - party.totalOut);
                      return (
                        <button
                          key={`${party.category}::${party.name}`}
                          type="button"
                          onClick={() =>
                            openDetailsWith({
                              period,
                              category: party.category,
                              party: party.name,
                            })
                          }
                          className="w-full text-left p-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--muted)]/50 transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-xs text-[var(--foreground)] truncate">
                                {party.name}
                              </span>
                              <Badge variant="accent">{party.category}</Badge>
                              <span className="text-[11px] text-[var(--muted-foreground)]">
                                · {party.count}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className="num text-xs font-bold"
                                style={{ color: net >= 0 ? 'var(--emerald)' : 'var(--rose)' }}
                              >
                                {mask(`${net < 0 ? '-' : '+'}${inr(net)}`)}
                              </span>
                              <ChevronRight size={14} className="text-[var(--muted-foreground)]" />
                            </div>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-[var(--muted)] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[var(--accent)]"
                              style={{ width: `${pct}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[var(--muted-foreground)]">
                            <span>
                              In: <strong style={{ color: 'var(--emerald)' }}>{mask(inr(party.totalIn))}</strong>
                            </span>
                            <span>
                              Out: <strong style={{ color: 'var(--rose)' }}>{mask(inr(party.totalOut))}</strong>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>

              {/* Recent Transactions Preview with Detail Option */}
              {summaryStats.recent.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-[var(--foreground)]">
                      Recent Transactions ({PERIOD_LABELS[period]})
                    </span>
                    <button
                      type="button"
                      onClick={() => openDetailsWith({ period })}
                      className="text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
                    >
                      All details ({summaryStats.count})
                    </button>
                  </div>

                  <Card>
                    {summaryStats.recent.map((e, idx) => (
                      <TransactionRow
                        key={e.id}
                        entry={e}
                        isLast={idx === summaryStats.recent.length - 1}
                        showDate
                        onSelect={handleEntryClick}
                        onViewReceipt={onViewReceipt}
                      />
                    ))}
                  </Card>
                </div>
              )}
            </div>
          ) : (
            /* DETAILS MODE: Full Searchable & Filterable Passbook Feed */
            <div className="space-y-3">
              {/* Search & Quick Filter Bar */}
              <div className="space-y-2">
                <div className="relative flex items-center">
                  <Search
                    size={15}
                    className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
                  />
                  <input
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search party, category, or note..."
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

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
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

                    {detailPeriodFilter !== 'all' && (
                      <FilterChip
                        label={PERIOD_LABELS[detailPeriodFilter]}
                        onClear={() => setDetailPeriodFilter('all')}
                      />
                    )}
                    {accountFilter !== 'all' && (
                      <FilterChip
                        label={accountFilter}
                        onClear={() => setAccountFilter('all')}
                      />
                    )}
                    {categoryFilter !== 'all' && (
                      <FilterChip
                        label={categoryFilter}
                        onClear={() => setCategoryFilter('all')}
                      />
                    )}
                    {partyFilter !== 'all' && (
                      <FilterChip
                        label={partyFilter}
                        onClear={() => setPartyFilter('all')}
                      />
                    )}
                  </div>
                  <span className="text-xs text-[var(--muted-foreground)] font-medium">
                    {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
              </div>

              {filtered.length === 0 ? (
                <EmptyState
                  icon={<Search size={20} />}
                  title="No matching transactions"
                  description="Try another search term or clear your active filter."
                  action={
                    <Button variant="outline" size="sm" onClick={resetDetailFilters}>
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
                          {dayEntries.map((e, idx) => (
                            <TransactionRow
                              key={e.id}
                              entry={e}
                              isLast={idx === dayEntries.length - 1}
                              onSelect={handleEntryClick}
                              onViewReceipt={onViewReceipt}
                            />
                          ))}
                        </Card>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function FilterChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--accent-surface)] text-[var(--accent-foreground)] border border-[var(--accent)]/30"
    >
      <span>{label}</span>
      <X size={11} />
    </button>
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
  const hasReceipt = hasEntryReceipt(e);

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
