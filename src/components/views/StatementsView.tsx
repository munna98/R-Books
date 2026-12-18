'use client';

import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Banknote,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FolderKanban,
  IndianRupee,
  Landmark,
  Paperclip,
  ReceiptText,
  RotateCcw,
  Search,
  Share2,
  User,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { formatDDMMYYYY, getEntryKindLabel, inr, isoDate, isOwnerParty, sanitizeAmountInput } from '@/lib/store';
import { shareStatementImage } from '@/lib/statementImage';
import {
  computeFilteredStatement,
  countActiveStatementFilters,
  createDefaultStatementFilters,
  formatStatementPresetLabel,
  getFinancialYearLabel,
  shiftYearMonth,
  type AccountFilter,
  type BalanceFilter,
  type DatePreset,
  type KindFilter,
  type ReceiptFilter,
  type StatementFilterState,
  type StatementSort,
  type TypeFilter,
} from '@/lib/statementFilters';
import { Badge, Button, Card, EmptyState, PrimaryBtn, SubPage } from '@/components/ui';
import type { Entry } from '@/lib/types';

type ActiveFilterPicker =
  | 'date'
  | 'category'
  | 'account'
  | 'mode'
  | 'type'
  | 'kind'
  | 'receipt'
  | 'amount'
  | 'sort'
  | null;

const SORT_LABELS: Record<StatementSort, string> = {
  date_desc: 'Newest',
  date_asc: 'Oldest',
  amount_desc: 'High ₹',
  amount_asc: 'Low ₹',
};

export default function StatementsView({
  filters: controlledFilters,
  onChangeFilters,
  openEdit,
  onViewReceipt,
}: {
  filters?: StatementFilterState;
  onChangeFilters?: (
    next: StatementFilterState | ((prev: StatementFilterState) => StatementFilterState)
  ) => void;
  openEdit: (entry: Entry) => void;
  onViewReceipt?: (entry: Entry) => void;
}) {
  const { entries, categories, allCategoryNames, parties } = useKhata();
  const [today] = useState(() => isoDate());
  const currentMonth = today.slice(0, 7);

  const [localFilters, setLocalFilters] = useState<StatementFilterState>(() =>
    createDefaultStatementFilters(today)
  );
  const filters = controlledFilters ?? localFilters;
  const setFilters = onChangeFilters ?? setLocalFilters;

  const [activePicker, setActivePicker] = useState<ActiveFilterPicker>(null);
  const [accountSearch, setAccountSearch] = useState('');
  const [isSharing, setIsSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);

  function updateFilters(patch: Partial<StatementFilterState>) {
    setFilters(prev => ({ ...prev, ...patch }));
  }

  function handlePresetChange(nextPreset: DatePreset) {
    if (nextPreset === 'this_month') {
      updateFilters({ preset: 'this_month', selectedMonth: currentMonth });
    } else if (nextPreset === 'last_month') {
      updateFilters({ preset: 'last_month', selectedMonth: shiftYearMonth(currentMonth, -1) });
    } else {
      updateFilters({ preset: nextPreset });
    }
    if (nextPreset !== 'custom') {
      setActivePicker(null);
    }
  }

  function handleStepMonth(delta: number) {
    setFilters(prev => {
      const baseYm =
        prev.preset === 'last_month'
          ? shiftYearMonth(currentMonth, -1)
          : prev.preset === 'this_month'
          ? currentMonth
          : prev.selectedMonth || currentMonth;
      const nextYm = shiftYearMonth(baseYm, delta);
      const prevMonth = shiftYearMonth(currentMonth, -1);
      const nextPreset: DatePreset =
        nextYm === currentMonth ? 'this_month' : nextYm === prevMonth ? 'last_month' : 'month';
      return {
        ...prev,
        preset: nextPreset,
        selectedMonth: nextYm,
      };
    });
  }

  function handleToggleCategory(cat: string) {
    setFilters(prev => {
      if (cat === 'all') {
        return { ...prev, categories: [] };
      }
      const catLower = cat.trim().toLowerCase();
      const exists = prev.categories.some(c => c.trim().toLowerCase() === catLower);
      const nextCategories = exists
        ? prev.categories.filter(c => c.trim().toLowerCase() !== catLower)
        : [...prev.categories, cat];

      return {
        ...prev,
        categories: nextCategories,
      };
    });
  }

  function handleSelectAccount(nextParty: string) {
    const clean = nextParty.trim();
    if (!clean || clean === 'all') {
      updateFilters({ party: 'all' });
    } else {
      updateFilters({ party: clean });
    }
    setAccountSearch('');
    setActivePicker(null);
  }

  function handleResetFilters() {
    setFilters(createDefaultStatementFilters(today));
    setAccountSearch('');
  }

  const scopedAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    const matched = q
      ? parties.filter(
          p =>
            p.name.toLowerCase().includes(q) ||
            p.groups.some(g => g.toLowerCase().includes(q)) ||
            (p.phone && p.phone.includes(q))
        )
      : parties;
    return [...matched].sort((a, b) => a.name.localeCompare(b.name));
  }, [parties, accountSearch]);

  const activeFilterCount = useMemo(() => countActiveStatementFilters(filters), [filters]);
  const presetLabel = useMemo(() => formatStatementPresetLabel(filters, today), [filters, today]);

  const {
    startDate,
    endDate,
    wasCustomSwapped,
    hasLedgerBalance,
    openingBalance,
    totalIn,
    totalOut,
    netPeriod,
    closingBalance,
    chronologicalPeriodEntries,
    displayEntries,
  } = useMemo(() => computeFilteredStatement(entries, filters, today), [entries, filters, today]);

  const isMonthSteppable =
    filters.preset === 'this_month' ||
    filters.preset === 'last_month' ||
    filters.preset === 'month';

  const categoryPillLabel =
    filters.categories.length === 0
      ? 'All Groups'
      : filters.categories.length === 1
      ? filters.categories[0]
      : `${filters.categories.length} Groups`;

  const hasAmountFilter =
    filters.minAmount.trim() !== '' || filters.maxAmount.trim() !== '';

  function handleDownloadCSV() {
    const headers = [
      'Date',
      'Group',
      'Account',
      'Purpose',
      'Payment Mode',
      'Direction',
      'Amount (INR)',
      ...(hasLedgerBalance ? ['Running Balance (INR)'] : []),
      'Receipt',
      'Note',
    ];

    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;

    const rows = chronologicalPeriodEntries.map(e => [
      formatDDMMYYYY(e.date),
      escapeCsv(e.category || 'General'),
      escapeCsv(e.party || ''),
      escapeCsv(getEntryKindLabel(e.type, e.kind)),
      e.account,
      e.type === 'in' ? 'Money IN' : 'Money OUT',
      e.amount,
      ...(hasLedgerBalance ? [e.filteredRunningBalance ?? ''] : []),
      hasEntryReceipt(e) ? 'Attached' : 'None',
      escapeCsv(e.note || ''),
    ]);

    const csvString = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvString], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const catTag =
      filters.categories.length === 1
        ? `_${filters.categories[0].replace(/\s+/g, '_')}`
        : filters.categories.length > 1
        ? `_${filters.categories.length}cats`
        : '';
    const partyTag = filters.party !== 'all' ? `_${filters.party.replace(/\s+/g, '_')}` : '';
    const startTag = startDate ? formatDDMMYYYY(startDate) : 'all';
    const endTag = endDate ? formatDDMMYYYY(endDate) : formatDDMMYYYY(today);

    const link = document.createElement('a');
    link.href = url;
    link.download = `RBook_Statement${catTag}${partyTag}_${startTag}_to_${endTag}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  async function handleShareImage() {
    if (isSharing) return;
    setIsSharing(true);
    try {
      const res = await shareStatementImage({
        periodLabel: presetLabel,
        categoriesFilter: filters.categories,
        partyFilter: filters.party,
        accountFilter: filters.account,
        typeFilter: filters.type,
        kindFilter: filters.kind,
        receiptFilter: filters.receipt,
        searchQuery: filters.search,
        minAmount: filters.minAmount,
        maxAmount: filters.maxAmount,
        hasLedgerBalance,
        openingBalance,
        totalIn,
        totalOut,
        netPeriod,
        closingBalance,
        periodEntries: chronologicalPeriodEntries,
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

  const balanceFilter: BalanceFilter = filters.balanceFilter ?? 'all';

  const sortedAccounts = useMemo(() => {
    const byBalance =
      balanceFilter === 'get'
        ? parties.filter(p => !isOwnerParty(p.key) && p.debtNet > 0.004)
        : balanceFilter === 'owe'
        ? parties.filter(p => !isOwnerParty(p.key) && p.debtNet < -0.004)
        : parties;

    const q = accountSearch.trim().toLowerCase();
    const matched = q
      ? byBalance.filter(
          p =>
            p.name.toLowerCase().includes(q) ||
            p.groups.some(g => g.toLowerCase().includes(q)) ||
            (p.phone && p.phone.includes(q))
        )
      : byBalance;
    return [...matched].sort(
      (a, b) =>
        Math.abs(b.debtNet) - Math.abs(a.debtNet) ||
        b.count - a.count ||
        a.name.localeCompare(b.name)
    );
  }, [parties, balanceFilter, accountSearch]);

  if (filters.party === 'all') {
    return (
      <div className="p-4 space-y-3.5">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] m-0">
            {balanceFilter === 'get'
              ? "You'll Get"
              : balanceFilter === 'owe'
              ? 'You Owe'
              : 'Statements'}
          </h1>
          <p className="text-xs text-[var(--muted-foreground)] mt-0.5 mb-0">
            {balanceFilter === 'get'
              ? 'Accounts that owe you · tap one to view its statement'
              : balanceFilter === 'owe'
              ? 'Accounts you owe · tap one to view its statement'
              : 'Tap an account to view its statement'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { v: 'all', label: 'All Accounts' },
              { v: 'get', label: "You'll Get" },
              { v: 'owe', label: 'You Owe' },
            ] as const
          ).map(opt => {
            const active = balanceFilter === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => updateFilters({ balanceFilter: opt.v })}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? opt.v === 'get'
                      ? 'bg-[var(--emerald-soft)] text-[var(--emerald)] border-[var(--emerald-border)]'
                      : opt.v === 'owe'
                      ? 'bg-[var(--rose-soft)] text-[var(--rose)] border-[var(--rose-border)]'
                      : 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative flex items-center">
          <Search
            size={15}
            className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
          />
          <input
            value={accountSearch}
            onChange={e => setAccountSearch(e.target.value)}
            placeholder="Search account, group, or phone..."
            className="w-full h-9 pl-9 pr-9 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/10 transition-all"
          />
          {accountSearch && (
            <button
              type="button"
              onClick={() => setAccountSearch('')}
              aria-label="Clear search"
              className="absolute right-2.5 p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {sortedAccounts.length === 0 ? (
          <EmptyState
            icon={<User size={20} />}
            title={
              parties.length === 0
                ? 'No accounts yet'
                : balanceFilter === 'get'
                ? 'No receivables'
                : balanceFilter === 'owe'
                ? 'No payables'
                : 'No matching accounts'
            }
            description={
              parties.length === 0
                ? 'Add an entry or account first to view its statement.'
                : balanceFilter !== 'all'
                ? 'No accounts currently match this balance filter.'
                : 'Try a different account name or group.'
            }
            action={
              accountSearch ? (
                <Button variant="outline" size="sm" onClick={() => setAccountSearch('')}>
                  Clear search
                </Button>
              ) : balanceFilter !== 'all' ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => updateFilters({ balanceFilter: 'all' })}
                >
                  Show all accounts
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Card>
            {sortedAccounts.map((p, idx) => {
              const isLast = idx === sortedAccounts.length - 1;
              const owner = isOwnerParty(p.key);
              const settled = Math.abs(p.debtNet) < 0.005;
              const isPositive = owner ? p.debtNet < -0.004 : p.debtNet > 0.004;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => handleSelectAccount(p.name)}
                  className={`w-full text-left flex items-center gap-3 px-3.5 py-3 hover:bg-[var(--muted)]/50 transition-colors ${
                    isLast ? '' : 'border-b border-[var(--border)]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-[var(--accent-surface)] text-[var(--accent-foreground)] grid place-items-center shrink-0 font-bold text-sm">
                    {p.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm text-[var(--foreground)] truncate">
                        {p.name}
                      </span>
                      {owner && <Badge variant="accent">Owner</Badge>}
                    </div>
                    <div className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
                      {p.count} {p.count === 1 ? 'entry' : 'entries'}
                      {p.groups.length > 0 ? ` · ${p.groups.join(', ')}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="text-right">
                      <div
                        className="num font-bold text-sm"
                        style={{
                          color: settled
                            ? 'var(--muted-foreground)'
                            : isPositive
                            ? 'var(--emerald)'
                            : 'var(--rose)',
                        }}
                      >
                        {settled
                          ? p.debtIn > 0 || p.debtOut > 0
                            ? 'Loan settled'
                            : 'No loan'
                          : inr(p.debtNet)}
                      </div>
                      {!settled ? (
                        <div className="text-[10px] text-[var(--muted-foreground)]">
                          {owner
                            ? isPositive
                              ? 'Biz owes'
                              : 'You owe'
                            : isPositive
                            ? 'You get'
                            : 'You owe'}
                        </div>
                      ) : p.regularOut > 0 ? (
                        <div className="num text-[10px] text-[var(--muted-foreground)]">
                          Exp {inr(p.regularOut)}
                        </div>
                      ) : null}
                    </div>
                    <ChevronRight size={15} className="text-[var(--muted-foreground)]" />
                  </div>
                </button>
              );
            })}
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-3.5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <button
            type="button"
            onClick={() => updateFilters({ party: 'all' })}
            aria-label="Back to accounts"
            title="Back to accounts"
            className="w-8 h-8 rounded-lg border border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors grid place-items-center shrink-0 mt-0.5"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-[var(--foreground)] m-0 truncate">
              {filters.party}
            </h1>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5 mb-0 truncate">
              Account Statement
            </p>
          </div>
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

      {/* Keyword Search Bar */}
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
        />
        <input
          value={filters.search}
          onChange={e => updateFilters({ search: e.target.value })}
          placeholder="Search account, group, note, or amount..."
          className="w-full h-9 pl-9 pr-9 rounded-xl bg-[var(--card)] border border-[var(--border)] text-xs sm:text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)] focus:ring-2 focus:ring-[var(--ring)]/10 transition-all"
        />
        {filters.search && (
          <button
            type="button"
            onClick={() => updateFilters({ search: '' })}
            aria-label="Clear search"
            className="absolute right-2.5 p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Individual Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {/* Date pill with inline Month Stepper when in month view */}
        <div
          className={`inline-flex items-center rounded-full text-xs font-medium border shrink-0 transition-colors ${
            filters.preset !== 'this_month'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)]'
          }`}
        >
          {isMonthSteppable && (
            <button
              type="button"
              onClick={() => handleStepMonth(-1)}
              aria-label="Previous month"
              className="pl-2 pr-1 py-1.5 hover:opacity-70 transition-opacity"
            >
              <ChevronLeft size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePicker('date')}
            className={`inline-flex items-center gap-1.5 py-1.5 ${
              isMonthSteppable ? 'px-1' : 'px-3'
            }`}
          >
            <Calendar size={12} />
            <span>{presetLabel}</span>
            {!isMonthSteppable && <ChevronDown size={12} className="opacity-60" />}
          </button>
          {isMonthSteppable && (
            <button
              type="button"
              onClick={() => handleStepMonth(1)}
              aria-label="Next month"
              className="pl-1 pr-2 py-1.5 hover:opacity-70 transition-opacity"
            >
              <ChevronRight size={13} />
            </button>
          )}
        </div>

        {/* Category Pill */}
        <div
          onClick={() => setActivePicker('category')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.categories.length > 0
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <FolderKanban size={12} />
          <span>{categoryPillLabel}</span>
          {filters.categories.length > 0 ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                handleToggleCategory('all');
              }}
              aria-label="Clear group filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {/* Account (Party) Pill */}
        <div
          onClick={() => {
            setAccountSearch('');
            setActivePicker('account');
          }}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.party !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <User size={12} />
          <span>{filters.party === 'all' ? 'All Accounts' : filters.party}</span>
          {filters.party !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateFilters({ party: 'all' });
              }}
              aria-label="Clear account filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {/* Payment Mode Pill */}
        <div
          onClick={() => setActivePicker('mode')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.account !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          {filters.account === 'Cash' && <Banknote size={12} />}
          {filters.account === 'Bank' && <Landmark size={12} />}
          <span>{filters.account === 'all' ? 'All Modes' : filters.account}</span>
          {filters.account !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateFilters({ account: 'all' });
              }}
              aria-label="Clear payment mode filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {/* Type Pill */}
        <div
          onClick={() => setActivePicker('type')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.type === 'in'
              ? 'bg-[var(--emerald-soft)] text-[var(--emerald)] border-[var(--emerald-border)]'
              : filters.type === 'out'
              ? 'bg-[var(--rose-soft)] text-[var(--rose)] border-[var(--rose-border)]'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <span>
            {filters.type === 'all'
              ? 'All Directions'
              : filters.type === 'in'
              ? 'Money IN'
              : 'Money OUT'}
          </span>
          {filters.type !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateFilters({ type: 'all' });
              }}
              aria-label="Clear type filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {/* Purpose Pill (Expenses/Income vs Loans/Debt) */}
        <div
          onClick={() => setActivePicker('kind')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.kind !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <span>
            {filters.kind === 'all'
              ? 'All Purposes'
              : filters.kind === 'regular'
              ? 'Income & Expenses'
              : 'Loans & Debt'}
          </span>
          {filters.kind !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateFilters({ kind: 'all' });
              }}
              aria-label="Clear purpose filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {/* Receipt Pill */}
        <div
          onClick={() => setActivePicker('receipt')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.receipt !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <Paperclip size={11} />
          <span>
            {filters.receipt === 'all'
              ? 'Receipts'
              : filters.receipt === 'with'
              ? 'With Receipt'
              : 'No Receipt'}
          </span>
          {filters.receipt !== 'all' ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateFilters({ receipt: 'all' });
              }}
              aria-label="Clear receipt filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {/* Amount Range Pill */}
        <div
          onClick={() => setActivePicker('amount')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            hasAmountFilter
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          <IndianRupee size={11} />
          <span>
            {hasAmountFilter
              ? `${filters.minAmount ? `≥₹${filters.minAmount}` : '₹0'} – ${
                  filters.maxAmount ? `≤₹${filters.maxAmount}` : 'Any'
                }`
              : 'Amount'}
          </span>
          {hasAmountFilter ? (
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateFilters({ minAmount: '', maxAmount: '' });
              }}
              aria-label="Clear amount filter"
              className="ml-0.5 inline-flex items-center"
            >
              <X size={12} />
            </button>
          ) : (
            <ChevronDown size={12} className="opacity-60" />
          )}
        </div>

        {(activeFilterCount > 0 || filters.sortBy !== 'date_desc') && (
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
              {hasLedgerBalance ? 'Closing' : 'Filtered Net'}
            </div>
            <div
              className="num font-bold text-base mt-0.5"
              style={{
                color: hasLedgerBalance
                  ? closingBalance < 0
                    ? 'var(--rose)'
                    : 'var(--foreground)'
                  : netPeriod >= 0
                  ? 'var(--emerald)'
                  : 'var(--rose)',
              }}
            >
              {hasLedgerBalance
                ? `${closingBalance < 0 ? '-' : ''}${inr(closingBalance)}`
                : `${netPeriod < 0 ? '-' : '+'}${inr(netPeriod)}`}
            </div>
          </div>
        </div>

        {hasLedgerBalance && startDate ? (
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
        ) : !hasLedgerBalance ? (
          <div className="border-t border-[var(--border)] mt-3 pt-2 text-[11px] text-[var(--muted-foreground)] text-center">
            Filtered subset · Clear type, search, receipt, and amount filters for running passbook balance
          </div>
        ) : null}
      </Card>

      {/* Entries Header & Sort Control */}
      <div className="flex items-center justify-between px-1">
        <span className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wider">
          Statement Entries ({displayEntries.length})
        </span>

        <button
          type="button"
          onClick={() => setActivePicker('sort')}
          title="Change sort order"
          className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[var(--card)] border border-[var(--border)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
        >
          <ArrowUpDown size={11} />
          <span>{SORT_LABELS[filters.sortBy]}</span>
        </button>
      </div>

      {chronologicalPeriodEntries.length > 65 && (
        <div className="px-3 py-2 rounded-xl bg-[var(--muted)]/70 border border-[var(--border)] text-[11px] text-[var(--muted-foreground)]">
          Showing {chronologicalPeriodEntries.length} matching entries. Share Image renders the first 65 chronological rows; use <strong>CSV</strong> for the complete export.
        </div>
      )}

      {displayEntries.length === 0 ? (
        <EmptyState
          icon={<ReceiptText size={20} />}
          title="No matching entries"
          description="Try widening your date range, adjusting amount bounds, or clearing active filters."
          action={
            activeFilterCount > 0 || filters.sortBy !== 'date_desc' ? (
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card>
          {displayEntries.map((e, idx) => {
            const isIn = e.type === 'in';
            const isDebt = e.kind === 'debt';
            const kindLabel = getEntryKindLabel(e.type, e.kind);
            const isLast = idx === displayEntries.length - 1;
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
                      <Badge variant={isDebt ? (isIn ? 'income' : 'expense') : 'secondary'}>
                        {kindLabel}
                      </Badge>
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
                    {hasLedgerBalance && e.filteredRunningBalance !== undefined && (
                      <div className="num text-[11px] text-[var(--muted-foreground)] mt-0.5">
                        Bal {e.filteredRunningBalance < 0 ? '-' : ''}
                        {inr(e.filteredRunningBalance)}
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

      {/* 1. Individual Date Range Picker */}
      <SubPage
        open={activePicker === 'date'}
        onClose={() => setActivePicker(null)}
        title="Date Range"
        description="Choose a time period for your statement"
      >
        <div className="grid grid-cols-2 gap-2 mb-3">
          {(
            [
              { v: 'today', label: 'Today' },
              { v: 'last_7', label: 'Last 7 Days' },
              { v: 'last_30', label: 'Last 30 Days' },
              { v: 'this_month', label: 'This Month' },
              { v: 'last_month', label: 'Last Month' },
              { v: 'this_quarter', label: 'This Quarter' },
              { v: 'fy', label: getFinancialYearLabel(today) },
              { v: 'this_year', label: `Year ${today.slice(0, 4)}` },
              { v: 'all', label: 'All Time' },
              { v: 'custom', label: 'Custom Range' },
            ] as { v: DatePreset; label: string }[]
          ).map(opt => {
            const active = filters.preset === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => handlePresetChange(opt.v)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check size={14} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>

        {filters.preset === 'custom' && (
          <div className="space-y-3 pt-1">
            <div className="bg-[var(--background)] p-3 rounded-xl border border-[var(--border)] space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                    From
                  </div>
                  <input
                    type="date"
                    value={filters.customStart}
                    onChange={e => updateFilters({ customStart: e.target.value })}
                    className="w-full min-w-0 bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                    To
                  </div>
                  <input
                    type="date"
                    value={filters.customEnd}
                    onChange={e => updateFilters({ customEnd: e.target.value })}
                    className="w-full min-w-0 bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
                  />
                </div>
              </div>
              {wasCustomSwapped && (
                <div className="text-[11px] text-[var(--amber)]">
                  Start date was after end date — range was automatically normalized.
                </div>
              )}
            </div>
            <PrimaryBtn onClick={() => setActivePicker(null)}>
              Apply Date Range
            </PrimaryBtn>
          </div>
        )}
      </SubPage>

      {/* 2. Individual Group Picker (Supports multi-select) */}
      <SubPage
        open={activePicker === 'category'}
        onClose={() => setActivePicker(null)}
        title="Filter by Group"
        description="Select one or more groups"
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                handleToggleCategory('all');
                setActivePicker(null);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                filters.categories.length === 0
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
              }`}
            >
              <span>All Groups</span>
              {filters.categories.length === 0 && <Check size={15} strokeWidth={2.5} />}
            </button>

            {allCategoryNames.map(c => {
              const isActive = filters.categories.some(
                sel => sel.trim().toLowerCase() === c.trim().toLowerCase()
              );
              const catSummary = categories.find(
                item => item.key === c.trim().toLowerCase()
              );
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleToggleCategory(c)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm transition-colors ${
                    isActive
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)] font-semibold'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)] font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="truncate">{c}</span>
                    {catSummary && (
                      <span
                        className={`text-[11px] ${
                          isActive ? 'opacity-80' : 'text-[var(--muted-foreground)]'
                        }`}
                      >
                        ({catSummary.count})
                      </span>
                    )}
                  </span>
                  {isActive && <Check size={15} strokeWidth={2.5} />}
                </button>
              );
            })}
          </div>

          <PrimaryBtn onClick={() => setActivePicker(null)}>
            Done ({displayEntries.length} {displayEntries.length === 1 ? 'entry' : 'entries'})
          </PrimaryBtn>
        </div>
      </SubPage>

      {/* 3. Individual Account Picker */}
      <SubPage
        open={activePicker === 'account'}
        onClose={() => setActivePicker(null)}
        title="Filter by Account"
        description="Select a person or account"
      >
        <div className="space-y-3">
          <div className="relative flex items-center">
            <Search
              size={14}
              className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
            />
            <input
              value={accountSearch}
              onChange={e => setAccountSearch(e.target.value)}
              placeholder="Search account, phone, or group..."
              autoFocus
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-[var(--background)] border border-[var(--input)] text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
            />
            {accountSearch && (
              <button
                type="button"
                onClick={() => setAccountSearch('')}
                aria-label="Clear account search"
                className="absolute right-2.5 p-1 text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {!accountSearch.trim() && (
              <button
                type="button"
                onClick={() => handleSelectAccount('all')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  filters.party === 'all'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>All Accounts</span>
                {filters.party === 'all' && <Check size={15} strokeWidth={2.5} />}
              </button>
            )}

            {scopedAccounts.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--muted-foreground)]">
                No matching accounts found.
              </div>
            ) : (
              scopedAccounts.map(acc => {
                const isSelected =
                  filters.party !== 'all' &&
                  filters.party.trim().toLowerCase() === acc.key;
                return (
                  <button
                    key={acc.key}
                    type="button"
                    onClick={() => handleSelectAccount(acc.name)}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      isSelected
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                        : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold truncate">{acc.name}</span>
                      </div>
                      {(acc.phone || acc.groups.length > 0) && (
                        <div
                          className={`text-[11px] mt-0.5 truncate ${
                            isSelected ? 'opacity-80' : 'text-[var(--muted-foreground)]'
                          }`}
                        >
                          {acc.phone ? acc.phone : ''}
                          {acc.phone && acc.groups.length > 0 ? ' · ' : ''}
                          {acc.groups.length > 0 ? acc.groups.join(', ') : ''}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check size={15} strokeWidth={2.5} className="shrink-0 ml-2" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </SubPage>

      {/* 4. Individual Payment Mode Picker */}
      <SubPage
        open={activePicker === 'mode'}
        onClose={() => setActivePicker(null)}
        title="Payment Mode"
        description="Filter by Cash or Bank / UPI"
      >
        <div className="space-y-1.5">
          {(
            [
              { v: 'all', label: 'All Modes', icon: null },
              { v: 'Cash', label: 'Cash Only', icon: <Banknote size={15} /> },
              { v: 'Bank', label: 'Bank / UPI Only', icon: <Landmark size={15} /> },
            ] as { v: AccountFilter; label: string; icon: React.ReactNode }[]
          ).map(opt => {
            const active = filters.account === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => {
                  updateFilters({ account: opt.v });
                  setActivePicker(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {opt.icon}
                  <span>{opt.label}</span>
                </span>
                {active && <Check size={15} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </SubPage>

      {/* 5. Individual Transaction Direction Picker */}
      <SubPage
        open={activePicker === 'type'}
        onClose={() => setActivePicker(null)}
        title="Money Direction"
        description="Show all entries, only Money IN, or only Money OUT"
      >
        <div className="space-y-1.5">
          {(
            [
              { v: 'all', label: 'All Directions', icon: null },
              { v: 'in', label: 'Money IN (+)', icon: <ArrowDownLeft size={15} /> },
              { v: 'out', label: 'Money OUT (-)', icon: <ArrowUpRight size={15} /> },
            ] as { v: TypeFilter; label: string; icon: React.ReactNode }[]
          ).map(opt => {
            const active = filters.type === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => {
                  updateFilters({ type: opt.v });
                  setActivePicker(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  active
                    ? opt.v === 'in'
                      ? 'bg-[var(--emerald)] text-white border-[var(--emerald)]'
                      : opt.v === 'out'
                      ? 'bg-[var(--rose)] text-white border-[var(--rose)]'
                      : 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {opt.icon}
                  <span>{opt.label}</span>
                </span>
                {active && <Check size={15} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </SubPage>

      {/* 5b. Purpose Picker (Income/Expense vs Loans/Debt) */}
      <SubPage
        open={activePicker === 'kind'}
        onClose={() => setActivePicker(null)}
        title="Purpose"
        description="Separate normal Income & Expenses from Loans & Debt"
      >
        <div className="space-y-1.5">
          {(
            [
              { v: 'all', label: 'All Purposes' },
              { v: 'regular', label: 'Income & Expenses Only' },
              { v: 'debt', label: 'Loans & Debt Only' },
            ] as { v: KindFilter; label: string }[]
          ).map(opt => {
            const active = filters.kind === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => {
                  updateFilters({ kind: opt.v });
                  setActivePicker(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check size={15} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </SubPage>

      {/* 6. Individual Receipt Attachment Picker */}
      <SubPage
        open={activePicker === 'receipt'}
        onClose={() => setActivePicker(null)}
        title="Receipt Attachment"
        description="Filter entries by attached receipt image"
      >
        <div className="space-y-1.5">
          {(
            [
              { v: 'all', label: 'All Entries' },
              { v: 'with', label: 'With Receipt' },
              { v: 'without', label: 'No Receipt' },
            ] as { v: ReceiptFilter; label: string }[]
          ).map(opt => {
            const active = filters.receipt === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => {
                  updateFilters({ receipt: opt.v });
                  setActivePicker(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check size={15} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </SubPage>

      {/* 7. Individual Amount Range Picker */}
      <SubPage
        open={activePicker === 'amount'}
        onClose={() => setActivePicker(null)}
        title="Amount Range (₹)"
        description="Filter transactions by minimum and maximum amount"
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                Min ₹
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={filters.minAmount}
                onChange={e => updateFilters({ minAmount: sanitizeAmountInput(e.target.value) })}
                placeholder="e.g. 500"
                className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                Max ₹
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={filters.maxAmount}
                onChange={e => updateFilters({ maxAmount: sanitizeAmountInput(e.target.value) })}
                placeholder="e.g. 10000"
                className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-2 text-sm text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
              />
            </div>
          </div>

          <div className="flex gap-2">
            {hasAmountFilter && (
              <Button
                variant="outline"
                size="lg"
                onClick={() => {
                  updateFilters({ minAmount: '', maxAmount: '' });
                  setActivePicker(null);
                }}
              >
                Clear
              </Button>
            )}
            <PrimaryBtn onClick={() => setActivePicker(null)}>
              Apply Amount Filter
            </PrimaryBtn>
          </div>
        </div>
      </SubPage>

      {/* 8. Individual Sort Order Picker */}
      <SubPage
        open={activePicker === 'sort'}
        onClose={() => setActivePicker(null)}
        title="Sort Order"
        description="Choose how statement entries are ordered"
      >
        <div className="space-y-1.5">
          {(
            [
              { v: 'date_desc', label: 'Newest First' },
              { v: 'date_asc', label: 'Oldest First (Passbook)' },
              { v: 'amount_desc', label: 'Amount: High → Low' },
              { v: 'amount_asc', label: 'Amount: Low → High' },
            ] as { v: StatementSort; label: string }[]
          ).map(opt => {
            const active = filters.sortBy === opt.v;
            return (
              <button
                key={opt.v}
                type="button"
                onClick={() => {
                  updateFilters({ sortBy: opt.v });
                  setActivePicker(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                    : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check size={15} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </SubPage>
    </div>
  );
}
