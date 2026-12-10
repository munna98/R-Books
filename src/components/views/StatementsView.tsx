'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calendar,
  Check,
  ChevronDown,
  Download,
  FolderKanban,
  Landmark,
  Paperclip,
  ReceiptText,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { formatDDMMYYYY, inr, isoDate } from '@/lib/store';
import { shareStatementImage } from '@/lib/statementImage';
import { Badge, Button, Card, EmptyState, PrimaryBtn, Sheet } from '@/components/ui';
import PartyCombobox from '@/components/PartyCombobox';
import type { Entry } from '@/lib/types';

type DatePreset = 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';
type AccountFilter = 'all' | 'Cash' | 'Bank';
type TypeFilter = 'all' | 'in' | 'out';

export default function StatementsView({
  openEdit,
  onViewReceipt,
}: {
  openEdit: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
}) {
  const { entries, allCategoryNames, parties } = useKhata();

  const today = isoDate();
  const currentYear = today.slice(0, 4);
  const currentMonth = today.slice(0, 7);

  const [preset, setPreset] = useState<DatePreset>('this_month');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [partyFilter, setPartyFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const [customStart, setCustomStart] = useState(currentMonth + '-01');
  const [customEnd, setCustomEnd] = useState(today);

  const [isSharing, setIsSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);

  function handleCategoryFilterChange(nextCat: string) {
    setCategoryFilter(nextCat);
    if (nextCat !== 'all' && partyFilter !== 'all') {
      const stillValid = parties.some(
        p =>
          p.categoryKey === nextCat.trim().toLowerCase() &&
          p.key === partyFilter.trim().toLowerCase()
      );
      if (!stillValid) {
        setPartyFilter('all');
      }
    }
  }

  function handlePartyFilterChange(nextParty: string, resolvedCategory?: string) {
    const clean = nextParty.trim();
    if (!clean) {
      setPartyFilter('all');
      return;
    }
    setPartyFilter(clean);
    if (resolvedCategory && categoryFilter === 'all') {
      setCategoryFilter(resolvedCategory);
    }
  }

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (preset !== 'this_month') count++;
    if (categoryFilter !== 'all') count++;
    if (partyFilter !== 'all') count++;
    if (accountFilter !== 'all') count++;
    if (typeFilter !== 'all') count++;
    return count;
  }, [preset, categoryFilter, partyFilter, accountFilter, typeFilter]);

  function handleResetFilters() {
    setPreset('this_month');
    setCategoryFilter('all');
    setPartyFilter('all');
    setAccountFilter('all');
    setTypeFilter('all');
    setCustomStart(currentMonth + '-01');
    setCustomEnd(today);
  }

  const presetLabel = useMemo(() => {
    if (preset === 'this_month') return 'This Month';
    if (preset === 'last_month') return 'Last Month';
    if (preset === 'this_year') return 'This Year';
    if (preset === 'all') return 'All Time';
    return `${formatDDMMYYYY(customStart)} - ${formatDDMMYYYY(customEnd)}`;
  }, [preset, customStart, customEnd]);

  const { startDate, endDate } = useMemo(() => {
    if (preset === 'this_month') {
      return { startDate: currentMonth + '-01', endDate: today };
    }
    if (preset === 'last_month') {
      const now = new Date();
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonthStr = isoDate(prev).slice(0, 7);
      const lastDayPrev = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
      return {
        startDate: prevMonthStr + '-01',
        endDate: prevMonthStr + '-' + String(lastDayPrev).padStart(2, '0'),
      };
    }
    if (preset === 'this_year') {
      return { startDate: currentYear + '-01-01', endDate: today };
    }
    if (preset === 'custom') {
      return { startDate: customStart, endDate: customEnd };
    }
    return { startDate: '', endDate: '' };
  }, [preset, currentMonth, currentYear, today, customStart, customEnd]);

  const sortedAll = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id),
    [entries]
  );

  const matchesCategoryAndParty = useCallback(
    (e: Entry): boolean => {
      if (
        categoryFilter !== 'all' &&
        (e.category || 'General').trim().toLowerCase() !== categoryFilter.trim().toLowerCase()
      ) {
        return false;
      }
      if (
        partyFilter !== 'all' &&
        e.party.trim().toLowerCase() !== partyFilter.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    },
    [categoryFilter, partyFilter]
  );

  const openingBalance = useMemo(() => {
    if (!startDate) return 0;
    return sortedAll
      .filter(e => {
        if (e.date >= startDate) return false;
        if (accountFilter !== 'all' && e.account !== accountFilter) return false;
        return matchesCategoryAndParty(e);
      })
      .reduce((sum, e) => sum + (e.type === 'in' ? e.amount : -e.amount), 0);
  }, [sortedAll, startDate, accountFilter, matchesCategoryAndParty]);

  const periodEntries = useMemo(() => {
    return sortedAll.filter(e => {
      if (startDate && e.date < startDate) return false;
      if (endDate && e.date > endDate) return false;
      if (accountFilter !== 'all' && e.account !== accountFilter) return false;
      if (typeFilter !== 'all' && e.type !== typeFilter) return false;
      return matchesCategoryAndParty(e);
    });
  }, [sortedAll, startDate, endDate, accountFilter, typeFilter, matchesCategoryAndParty]);

  const totalIn = useMemo(
    () => periodEntries.filter(e => e.type === 'in').reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );

  const totalOut = useMemo(
    () => periodEntries.filter(e => e.type === 'out').reduce((s, e) => s + e.amount, 0),
    [periodEntries]
  );

  const netPeriod = totalIn - totalOut;
  const closingBalance = openingBalance + netPeriod;

  function handleDownloadCSV() {
    const headers = ['Date', 'Category', 'Account', 'Payment Mode', 'Type', 'Amount (INR)', 'Note'];
    const rows = periodEntries.map(e => [
      formatDDMMYYYY(e.date),
      `"${(e.category || 'General').replace(/"/g, '""')}"`,
      `"${(e.party || '').replace(/"/g, '""')}"`,
      e.account,
      e.type === 'in' ? 'Cash IN' : 'Cash OUT',
      e.amount,
      `"${(e.note || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const catTag = categoryFilter !== 'all' ? `_${categoryFilter.replace(/\s+/g, '_')}` : '';
    const partyTag = partyFilter !== 'all' ? `_${partyFilter.replace(/\s+/g, '_')}` : '';
    const startTag = startDate ? formatDDMMYYYY(startDate) : 'all';
    const endTag = endDate ? formatDDMMYYYY(endDate) : formatDDMMYYYY(today);
    link.setAttribute('download', `RBook_Statement${catTag}${partyTag}_${startTag}_to_${endTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function handleShareImage() {
    if (isSharing) return;
    setIsSharing(true);
    try {
      const res = await shareStatementImage({
        periodLabel: presetLabel,
        categoryFilter,
        partyFilter,
        accountFilter,
        typeFilter,
        openingBalance,
        totalIn,
        totalOut,
        netPeriod,
        closingBalance,
        periodEntries,
      });

      if (res.success) {
        setShareSuccess(res.method === 'share' ? 'Shared' : 'Saved');
        setTimeout(() => setShareSuccess(null), 2500);
      }
    } catch (err) {
      console.error('Error sharing statement image:', err);
    } finally {
      setIsSharing(false);
    }
  }

  return (
    <div className="p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] m-0">
            Statements
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5 mb-0">
            Filter &amp; export passbook records
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={handleShareImage}
            disabled={isSharing}
            title="Share statement image"
          >
            {isSharing ? (
              <span>Creating...</span>
            ) : shareSuccess ? (
              <>
                <Check size={13} className="text-[var(--emerald)]" />
                <span className="text-[var(--emerald)]">{shareSuccess}</span>
              </>
            ) : (
              <>
                <Share2 size={13} />
                <span>Share</span>
              </>
            )}
          </Button>

          <Button
            variant="default"
            size="sm"
            onClick={handleDownloadCSV}
            title="Download Excel / CSV"
          >
            <Download size={13} />
            <span>CSV</span>
          </Button>
        </div>
      </div>

      {/* Quick Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border shrink-0 transition-colors ${
            activeFilterCount > 0
              ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <SlidersHorizontal size={12} />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="w-4 h-4 rounded-full bg-[var(--primary-foreground)] text-[var(--primary)] text-[10px] font-bold grid place-items-center">
              {activeFilterCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 transition-colors ${
            preset !== 'this_month'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <Calendar size={12} />
          <span>{presetLabel}</span>
          <ChevronDown size={12} className="opacity-60" />
        </button>

        <div
          onClick={() => setFilterSheetOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            categoryFilter !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <FolderKanban size={12} />
          <span>{categoryFilter === 'all' ? 'All Categories' : categoryFilter}</span>
          {categoryFilter !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                handleCategoryFilterChange('all');
              }}
              aria-label="Clear category filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        <div
          onClick={() => setFilterSheetOpen(true)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            partyFilter !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <User size={12} />
          <span>{partyFilter === 'all' ? 'All Accounts' : partyFilter}</span>
          {partyFilter !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                setPartyFilter('all');
              }}
              aria-label="Clear party filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setAccountFilter(curr =>
              curr === 'all' ? 'Cash' : curr === 'Cash' ? 'Bank' : 'all'
            );
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 transition-colors ${
            accountFilter !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          {accountFilter === 'Cash' && <Banknote size={12} />}
          {accountFilter === 'Bank' && <Landmark size={12} />}
          <span>{accountFilter === 'all' ? 'All Modes' : accountFilter}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTypeFilter(curr =>
              curr === 'all' ? 'in' : curr === 'in' ? 'out' : 'all'
            );
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 transition-colors ${
            typeFilter === 'in'
              ? 'bg-[var(--emerald-soft)] text-[var(--emerald)] border-[var(--emerald-border)]'
              : typeFilter === 'out'
              ? 'bg-[var(--rose-soft)] text-[var(--rose)] border-[var(--rose-border)]'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <span>
            {typeFilter === 'all'
              ? 'All Types'
              : typeFilter === 'in'
              ? 'Cash IN'
              : 'Cash OUT'}
          </span>
        </button>

        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold text-[var(--rose)] border border-[var(--rose-border)] hover:bg-[var(--rose-soft)] shrink-0"
          >
            <RotateCcw size={11} />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Summary Card */}
      <Card className="p-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              Cash IN
            </div>
            <div className="num font-bold text-base mt-0.5" style={{ color: 'var(--emerald)' }}>
              {inr(totalIn)}
            </div>
          </div>

          <div className="border-x border-[var(--border)]">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              Cash OUT
            </div>
            <div className="num font-bold text-base mt-0.5" style={{ color: 'var(--rose)' }}>
              {inr(totalOut)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--muted-foreground)]">
              Closing
            </div>
            <div
              className="num font-bold text-base mt-0.5"
              style={{ color: closingBalance < 0 ? 'var(--rose)' : 'var(--foreground)' }}
            >
              {closingBalance < 0 ? '-' : ''}
              {inr(closingBalance)}
            </div>
          </div>
        </div>

        {startDate && (
          <div className="flex items-center justify-between border-t border-[var(--border)] mt-3 pt-2.5 text-xs text-[var(--muted-foreground)]">
            <span>
              Opening:{' '}
              <strong className="num text-[var(--foreground)]">
                {openingBalance < 0 ? '-' : ''}
                {inr(openingBalance)}
              </strong>
            </span>
            <span>
              Net change:{' '}
              <strong
                className="num"
                style={{ color: netPeriod >= 0 ? 'var(--emerald)' : 'var(--rose)' }}
              >
                {netPeriod < 0 ? '-' : '+'}
                {inr(netPeriod)}
              </strong>
            </span>
          </div>
        )}
      </Card>

      {/* Entries Header */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
          Statement Entries ({periodEntries.length})
        </span>
      </div>

      {periodEntries.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={20} />}
          title="No entries for this period"
          description="Try selecting a wider date range or clearing your category or party filters."
          action={
            activeFilterCount > 0 ? (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          {[...periodEntries].reverse().map((e, idx) => {
            const isIn = e.type === 'in';
            const isLast = idx === periodEntries.length - 1;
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
                    className={`w-8 h-8 rounded-lg grid place-items-center shrink-0 ${
                      isIn
                        ? 'bg-[var(--emerald-soft)] text-[var(--emerald)]'
                        : 'bg-[var(--rose-soft)] text-[var(--rose)]'
                    }`}
                  >
                    {isIn ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm text-[var(--foreground)] truncate">
                        {e.party}
                      </span>
                      {e.category && <Badge variant="accent">{e.category}</Badge>}
                      <Badge variant="outline">{e.account}</Badge>
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
                      {formatDDMMYYYY(e.date)}
                      {e.note ? ` · ${e.note}` : ''}
                    </div>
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
      )}

      {/* Filter Bottom Sheet */}
      <Sheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Statement Filters"
        description="Narrow down entries by date, category, account, or payment mode"
      >
        {activeFilterCount > 0 && (
          <div className="flex justify-end mb-3">
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--rose)] hover:underline"
            >
              <RotateCcw size={12} />
              <span>Reset all filters</span>
            </button>
          </div>
        )}

        {/* 1. Date Range */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Date Range
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2">
            {[
              { v: 'this_month', label: 'This Month' },
              { v: 'last_month', label: 'Last Month' },
              { v: 'this_year', label: 'This Year' },
              { v: 'all', label: 'All Time' },
              { v: 'custom', label: 'Custom' },
            ].map(opt => {
              const active = preset === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setPreset(opt.v as DatePreset)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {preset === 'custom' && (
            <div className="grid grid-cols-2 gap-2 mt-2 bg-[var(--background)] p-3 rounded-xl border border-[var(--border)]">
              <div>
                <div className="text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                  From
                </div>
                <input
                  type="date"
                  value={customStart}
                  onChange={e => setCustomStart(e.target.value)}
                  className="w-full bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
                />
              </div>
              <div>
                <div className="text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                  To
                </div>
                <input
                  type="date"
                  value={customEnd}
                  onChange={e => setCustomEnd(e.target.value)}
                  className="w-full bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2. Category */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Category
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { v: 'all', label: 'All Categories' },
              ...allCategoryNames.map(c => ({ v: c, label: c })),
            ].map(opt => {
              const isActive = categoryFilter.toLowerCase() === opt.v.toLowerCase();
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => handleCategoryFilterChange(opt.v)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    isActive
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Account (Ledger) */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Account
            </span>
            {partyFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setPartyFilter('all')}
                className="text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
              >
                Show All
              </button>
            )}
          </div>
          <PartyCombobox
            value={partyFilter === 'all' ? '' : partyFilter}
            selectedCategory={categoryFilter === 'all' ? '' : categoryFilter}
            onChange={(val, resolvedCat) => handlePartyFilterChange(val, resolvedCat)}
            parties={parties}
            allowCreate={false}
            placeholder={
              categoryFilter === 'all'
                ? 'Search account or phone (empty for all)...'
                : `Search account in ${categoryFilter}...`
            }
          />
        </div>

        {/* 4. Payment Mode */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Payment Mode
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { v: 'all', label: 'All Modes' },
              { v: 'Cash', label: 'Cash Only' },
              { v: 'Bank', label: 'Bank Only' },
            ].map(opt => {
              const active = accountFilter === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setAccountFilter(opt.v as AccountFilter)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    active
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 5. Transaction Type */}
        <div className="mb-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Transaction Type
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { v: 'all', label: 'All Types' },
              { v: 'in', label: 'Cash IN' },
              { v: 'out', label: 'Cash OUT' },
            ].map(opt => {
              const active = typeFilter === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setTypeFilter(opt.v as TypeFilter)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-colors ${
                    active
                      ? opt.v === 'in'
                        ? 'bg-[var(--emerald)] text-white border-[var(--emerald)]'
                        : opt.v === 'out'
                        ? 'bg-[var(--rose)] text-white border-[var(--rose)]'
                        : 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <PrimaryBtn onClick={() => setFilterSheetOpen(false)}>
          Show {periodEntries.length} {periodEntries.length === 1 ? 'Entry' : 'Entries'}
        </PrimaryBtn>
      </Sheet>
    </div>
  );
}
