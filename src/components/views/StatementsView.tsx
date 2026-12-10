'use client';

import { useMemo, useRef, useState } from 'react';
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
  Landmark,
  Paperclip,
  ReceiptText,
  RotateCcw,
  Search,
  Share2,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { useKhata } from '@/context/KhataContext';
import { hasEntryReceipt } from '@/lib/receipts';
import { formatDDMMYYYY, inr, isoDate, sanitizeAmountInput } from '@/lib/store';
import { shareStatementImage } from '@/lib/statementImage';
import {
  computeFilteredStatement,
  countActiveStatementFilters,
  createDefaultStatementFilters,
  formatStatementPresetLabel,
  getFinancialYearLabel,
  shiftYearMonth,
  type AccountFilter,
  type DatePreset,
  type ReceiptFilter,
  type StatementFilterState,
  type StatementSort,
  type TypeFilter,
} from '@/lib/statementFilters';
import { Badge, Button, Card, EmptyState, PrimaryBtn, Sheet } from '@/components/ui';
import PartyCombobox from '@/components/PartyCombobox';
import type { Entry } from '@/lib/types';

type SheetSection = 'date' | 'category' | 'account' | 'filters';

const SORT_LABELS: Record<StatementSort, string> = {
  date_desc: 'Newest',
  date_asc: 'Oldest',
  amount_desc: 'High ₹',
  amount_asc: 'Low ₹',
};

const SORT_CYCLE: StatementSort[] = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc'];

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
  const { entries, allCategoryNames, parties } = useKhata();
  const [today] = useState(() => isoDate());
  const currentMonth = today.slice(0, 7);

  const [localFilters, setLocalFilters] = useState<StatementFilterState>(() =>
    createDefaultStatementFilters(today)
  );
  const filters = controlledFilters ?? localFilters;
  const setFilters = onChangeFilters ?? setLocalFilters;

  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);

  const dateSectionRef = useRef<HTMLDivElement>(null);
  const categorySectionRef = useRef<HTMLDivElement>(null);
  const accountSectionRef = useRef<HTMLDivElement>(null);

  function openSheetAt(section: SheetSection = 'filters') {
    setFilterSheetOpen(true);
    if (section === 'filters') return;
    requestAnimationFrame(() => {
      const target =
        section === 'date'
          ? dateSectionRef.current
          : section === 'category'
          ? categorySectionRef.current
          : accountSectionRef.current;
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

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
        return { ...prev, categories: [], partyCategory: '' };
      }
      const catLower = cat.trim().toLowerCase();
      const exists = prev.categories.some(c => c.trim().toLowerCase() === catLower);
      const nextCategories = exists
        ? prev.categories.filter(c => c.trim().toLowerCase() !== catLower)
        : [...prev.categories, cat];

      let nextParty = prev.party;
      let nextPartyCategory = prev.partyCategory;
      if (nextCategories.length > 0 && prev.party !== 'all') {
        const nextCatSet = new Set(nextCategories.map(c => c.trim().toLowerCase()));
        const stillValid = parties.some(
          p => nextCatSet.has(p.categoryKey) && p.key === prev.party.trim().toLowerCase()
        );
        if (!stillValid) {
          nextParty = 'all';
          nextPartyCategory = '';
        } else if (nextPartyCategory && !nextCatSet.has(nextPartyCategory.trim().toLowerCase())) {
          nextPartyCategory = '';
        }
      }

      return {
        ...prev,
        categories: nextCategories,
        party: nextParty,
        partyCategory: nextPartyCategory,
      };
    });
  }

  function handlePartyFilterChange(nextParty: string, resolvedCategory?: string) {
    const clean = nextParty.trim();
    if (!clean) {
      updateFilters({ party: 'all', partyCategory: '' });
      return;
    }
    setFilters(prev => ({
      ...prev,
      party: clean,
      partyCategory: resolvedCategory || prev.partyCategory || '',
      categories:
        prev.categories.length === 0 && resolvedCategory ? [resolvedCategory] : prev.categories,
    }));
  }

  function handleResetFilters() {
    setFilters(createDefaultStatementFilters(today));
  }

  const scopedPartiesForCombobox = useMemo(() => {
    if (filters.categories.length === 0) return parties;
    const allowed = new Set(filters.categories.map(c => c.trim().toLowerCase()));
    return parties.filter(p => allowed.has(p.categoryKey));
  }, [parties, filters.categories]);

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
      ? 'All Categories'
      : filters.categories.length === 1
      ? filters.categories[0]
      : `${filters.categories.length} Categories`;

  const hasAmountFilter =
    filters.minAmount.trim() !== '' || filters.maxAmount.trim() !== '';

  function handleDownloadCSV() {
    const headers = [
      'Date',
      'Category',
      'Account',
      'Payment Mode',
      'Type',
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
      e.account,
      e.type === 'in' ? 'Cash IN' : 'Cash OUT',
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

  return (
    <div className="p-4 space-y-3.5">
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

      {/* Keyword Search Bar */}
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 text-[var(--muted-foreground)] pointer-events-none"
        />
        <input
          value={filters.search}
          onChange={e => updateFilters({ search: e.target.value })}
          placeholder="Search account, category, note, or amount..."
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

      {/* Quick Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        <button
          type="button"
          onClick={() => openSheetAt('filters')}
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
            onClick={() => openSheetAt('date')}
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
          onClick={() => openSheetAt('category')}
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
              aria-label="Clear category filter"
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
          onClick={() => openSheetAt('account')}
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
                updateFilters({ party: 'all', partyCategory: '' });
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

        {/* Payment Mode Quick Toggle Pill */}
        <div
          onClick={() =>
            updateFilters({
              account:
                filters.account === 'all'
                  ? 'Cash'
                  : filters.account === 'Cash'
                  ? 'Bank'
                  : 'all',
            })
          }
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer transition-colors ${
            filters.account !== 'all'
              ? 'bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30'
              : 'bg-[var(--card)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
          }`}
        >
          {filters.account === 'Cash' && <Banknote size={12} />}
          {filters.account === 'Bank' && <Landmark size={12} />}
          <span>{filters.account === 'all' ? 'All Modes' : filters.account}</span>
          {filters.account !== 'all' && (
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
          )}
        </div>

        {/* Type Quick Toggle Pill */}
        <div
          onClick={() =>
            updateFilters({
              type:
                filters.type === 'all' ? 'in' : filters.type === 'in' ? 'out' : 'all',
            })
          }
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
              ? 'All Types'
              : filters.type === 'in'
              ? 'Cash IN'
              : 'Cash OUT'}
          </span>
          {filters.type !== 'all' && (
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
          )}
        </div>

        {/* Receipt Quick Toggle Pill */}
        <div
          onClick={() =>
            updateFilters({
              receipt:
                filters.receipt === 'all'
                  ? 'with'
                  : filters.receipt === 'with'
                  ? 'without'
                  : 'all',
            })
          }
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
          {filters.receipt !== 'all' && (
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
          )}
        </div>

        {/* Active Amount Range Chip */}
        {hasAmountFilter && (
          <div
            onClick={() => openSheetAt('filters')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border shrink-0 cursor-pointer bg-[var(--accent-surface)] text-[var(--accent-foreground)] border-[var(--accent)]/30"
          >
            <span>
              {filters.minAmount ? `≥₹${filters.minAmount}` : '₹0'}
              {' – '}
              {filters.maxAmount ? `≤₹${filters.maxAmount}` : 'Any'}
            </span>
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
          </div>
        )}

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
          onClick={() => {
            const idx = SORT_CYCLE.indexOf(filters.sortBy);
            const next = SORT_CYCLE[(idx + 1) % SORT_CYCLE.length];
            updateFilters({ sortBy: next });
          }}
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

      {/* Filter Bottom Sheet */}
      <Sheet
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        title="Statement Filters"
        description="Narrow down entries by date, category, account, receipt, or amount"
      >
        {(activeFilterCount > 0 || filters.sortBy !== 'date_desc') && (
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
        <div ref={dateSectionRef} className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Date Range
          </div>
          <div className="grid grid-cols-3 gap-1.5 mb-2">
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
                { v: 'custom', label: 'Custom' },
              ] as { v: DatePreset; label: string }[]
            ).map(opt => {
              const active = filters.preset === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => handlePresetChange(opt.v)}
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

          {filters.preset === 'custom' && (
            <div className="mt-2 bg-[var(--background)] p-3 rounded-xl border border-[var(--border)] space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                    From
                  </div>
                  <input
                    type="date"
                    value={filters.customStart}
                    onChange={e => updateFilters({ customStart: e.target.value })}
                    className="w-full bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
                  />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-[var(--muted-foreground)] mb-1">
                    To
                  </div>
                  <input
                    type="date"
                    value={filters.customEnd}
                    onChange={e => updateFilters({ customEnd: e.target.value })}
                    className="w-full bg-[var(--card)] border border-[var(--border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--foreground)] outline-none focus:border-[var(--ring)]"
                  />
                </div>
              </div>
              {wasCustomSwapped && (
                <div className="text-[11px] text-[var(--amber)]">
                  Start date was after end date — range was automatically normalized.
                </div>
              )}
            </div>
          )}
        </div>

        {/* 2. Category (Multi-select) */}
        <div ref={categorySectionRef} className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Categories {filters.categories.length > 0 ? `(${filters.categories.length})` : ''}
            </span>
            {filters.categories.length > 0 && (
              <button
                type="button"
                onClick={() => handleToggleCategory('all')}
                className="text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
              >
                Show All
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleToggleCategory('all')}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                filters.categories.length === 0
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                  : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
              }`}
            >
              All Categories
            </button>
            {allCategoryNames.map(c => {
              const isActive = filters.categories.some(
                sel => sel.trim().toLowerCase() === c.trim().toLowerCase()
              );
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleToggleCategory(c)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    isActive
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-[var(--primary)]'
                      : 'bg-[var(--background)] text-[var(--foreground)] border-[var(--border)] hover:bg-[var(--muted)]'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Account (Ledger) */}
        <div ref={accountSectionRef} className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Account
            </span>
            {filters.party !== 'all' && (
              <button
                type="button"
                onClick={() => updateFilters({ party: 'all', partyCategory: '' })}
                className="text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
              >
                Show All
              </button>
            )}
          </div>
          <PartyCombobox
            value={filters.party === 'all' ? '' : filters.party}
            selectedCategory={filters.categories.length === 1 ? filters.categories[0] : ''}
            onChange={(val, resolvedCat) => handlePartyFilterChange(val, resolvedCat)}
            parties={scopedPartiesForCombobox}
            allowCreate={false}
            placeholder={
              filters.categories.length === 0
                ? 'Search account or phone (empty for all)...'
                : filters.categories.length === 1
                ? `Search account in ${filters.categories[0]}...`
                : 'Search account in selected categories...'
            }
          />
        </div>

        {/* 4. Payment Mode */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Payment Mode
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { v: 'all', label: 'All Modes' },
                { v: 'Cash', label: 'Cash Only' },
                { v: 'Bank', label: 'Bank Only' },
              ] as { v: AccountFilter; label: string }[]
            ).map(opt => {
              const active = filters.account === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => updateFilters({ account: opt.v })}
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
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Transaction Type
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { v: 'all', label: 'All Types' },
                { v: 'in', label: 'Cash IN' },
                { v: 'out', label: 'Cash OUT' },
              ] as { v: TypeFilter; label: string }[]
            ).map(opt => {
              const active = filters.type === opt.v;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => updateFilters({ type: opt.v })}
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

        {/* 6. Receipt Attachment */}
        <div className="mb-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Receipt Attachment
          </div>
          <div className="grid grid-cols-3 gap-2">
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
                  onClick={() => updateFilters({ receipt: opt.v })}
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

        {/* 7. Amount Range */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Amount Range (₹)
            </span>
            {hasAmountFilter && (
              <button
                type="button"
                onClick={() => updateFilters({ minAmount: '', maxAmount: '' })}
                className="text-xs font-semibold text-[var(--accent-foreground)] hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              inputMode="decimal"
              value={filters.minAmount}
              onChange={e => updateFilters({ minAmount: sanitizeAmountInput(e.target.value) })}
              placeholder="Min ₹ (e.g. 500)"
              className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
            />
            <input
              type="text"
              inputMode="decimal"
              value={filters.maxAmount}
              onChange={e => updateFilters({ maxAmount: sanitizeAmountInput(e.target.value) })}
              placeholder="Max ₹ (e.g. 10000)"
              className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-3 py-2 text-xs text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] outline-none focus:border-[var(--ring)]"
            />
          </div>
        </div>

        {/* 8. Sort Order */}
        <div className="mb-5">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-2">
            Sort Order
          </div>
          <div className="grid grid-cols-2 gap-2">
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
                  onClick={() => updateFilters({ sortBy: opt.v })}
                  className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-colors ${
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

        <PrimaryBtn onClick={() => setFilterSheetOpen(false)}>
          Show {displayEntries.length} {displayEntries.length === 1 ? 'Entry' : 'Entries'}
        </PrimaryBtn>
      </Sheet>
    </div>
  );
}
