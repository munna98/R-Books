import { hasEntryReceipt } from './receipts';
import { formatDDMMYYYY, getEntryKindLabel, isoDate, r2 } from './store';
import type { Entry } from './types';

export type DatePreset =
  | 'today'
  | 'last_7'
  | 'last_30'
  | 'this_month'
  | 'last_month'
  | 'month'
  | 'this_quarter'
  | 'fy'
  | 'this_year'
  | 'all'
  | 'custom';

export type AccountFilter = 'all' | 'Cash' | 'Bank';
export type TypeFilter = 'all' | 'in' | 'out';
export type KindFilter = 'all' | 'regular' | 'debt';
export type BalanceFilter = 'all' | 'get' | 'owe';
export type ReceiptFilter = 'all' | 'with' | 'without';
export type StatementSort = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

export interface StatementFilterState {
  preset: DatePreset;
  selectedMonth: string; // YYYY-MM, used for 'this_month', 'last_month', 'month'
  customStart: string;
  customEnd: string;
  categories: string[]; // empty => all groups
  party: string; // 'all' => all accounts
  account: AccountFilter;
  type: TypeFilter;
  kind: KindFilter;
  balanceFilter: BalanceFilter;
  receipt: ReceiptFilter;
  search: string;
  minAmount: string;
  maxAmount: string;
  sortBy: StatementSort;
}

export interface StatementEntryRow extends Entry {
  filteredRunningBalance?: number;
}

export const STATEMENT_FILTERS_STORAGE_KEY = 'rbooks-statement-filters-v2';

export function createDefaultStatementFilters(todayStr = isoDate()): StatementFilterState {
  const currentMonth = todayStr.slice(0, 7);
  return {
    preset: 'this_month',
    selectedMonth: currentMonth,
    customStart: `${currentMonth}-01`,
    customEnd: todayStr,
    categories: [],
    party: 'all',
    account: 'all',
    type: 'all',
    kind: 'all',
    balanceFilter: 'all',
    receipt: 'all',
    search: '',
    minAmount: '',
    maxAmount: '',
    sortBy: 'date_desc',
  };
}

export function loadSavedStatementFilters(todayStr = isoDate()): StatementFilterState {
  const defaults = createDefaultStatementFilters(todayStr);
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.sessionStorage.getItem(STATEMENT_FILTERS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<StatementFilterState>;
    return {
      ...defaults,
      ...parsed,
      kind: parsed.kind === 'regular' || parsed.kind === 'debt' ? parsed.kind : 'all',
      categories: Array.isArray(parsed.categories)
        ? parsed.categories.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        : defaults.categories,
    };
  } catch {
    return defaults;
  }
}

export function saveStatementFilters(filters: StatementFilterState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STATEMENT_FILTERS_STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function shiftYearMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return isoDate().slice(0, 7);
  const d = new Date(y, m - 1 + delta, 15);
  return isoDate(d).slice(0, 7);
}

export function getMonthBounds(ym: string): { start: string; end: string } {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) {
    const today = isoDate();
    const cm = today.slice(0, 7);
    return { start: `${cm}-01`, end: today };
  }
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getFinancialYearLabel(todayStr = isoDate()): string {
  const [y, m] = todayStr.split('-').map(Number);
  const fyStartYear = m >= 4 ? y : y - 1;
  const fyEndShort = String((fyStartYear + 1) % 100).padStart(2, '0');
  return `FY ${fyStartYear}-${fyEndShort}`;
}

export function resolveStatementDateRange(
  filters: StatementFilterState,
  todayStr = isoDate()
): { startDate: string; endDate: string; wasCustomSwapped: boolean } {
  const [ty, tm, td] = todayStr.split('-').map(Number);
  const currentYear = todayStr.slice(0, 4);
  const currentMonth = todayStr.slice(0, 7);

  switch (filters.preset) {
    case 'today':
      return { startDate: todayStr, endDate: todayStr, wasCustomSwapped: false };

    case 'last_7': {
      const start = isoDate(new Date(ty, tm - 1, td - 6));
      return { startDate: start, endDate: todayStr, wasCustomSwapped: false };
    }

    case 'last_30': {
      const start = isoDate(new Date(ty, tm - 1, td - 29));
      return { startDate: start, endDate: todayStr, wasCustomSwapped: false };
    }

    case 'this_month':
      return {
        startDate: `${currentMonth}-01`,
        endDate: todayStr,
        wasCustomSwapped: false,
      };

    case 'last_month': {
      const prevYm = shiftYearMonth(currentMonth, -1);
      const bounds = getMonthBounds(prevYm);
      return { startDate: bounds.start, endDate: bounds.end, wasCustomSwapped: false };
    }

    case 'month': {
      const ym = filters.selectedMonth || currentMonth;
      if (ym === currentMonth) {
        return { startDate: `${currentMonth}-01`, endDate: todayStr, wasCustomSwapped: false };
      }
      const bounds = getMonthBounds(ym);
      return { startDate: bounds.start, endDate: bounds.end, wasCustomSwapped: false };
    }

    case 'this_quarter': {
      const qStartMonthIdx = Math.floor((tm - 1) / 3) * 3;
      const start = isoDate(new Date(ty, qStartMonthIdx, 1));
      return { startDate: start, endDate: todayStr, wasCustomSwapped: false };
    }

    case 'fy': {
      const fyStartYear = tm >= 4 ? ty : ty - 1;
      return {
        startDate: `${fyStartYear}-04-01`,
        endDate: todayStr,
        wasCustomSwapped: false,
      };
    }

    case 'this_year':
      return {
        startDate: `${currentYear}-01-01`,
        endDate: todayStr,
        wasCustomSwapped: false,
      };

    case 'custom': {
      const s = filters.customStart;
      const e = filters.customEnd;
      if (s && e && s > e) {
        return { startDate: e, endDate: s, wasCustomSwapped: true };
      }
      return { startDate: s, endDate: e, wasCustomSwapped: false };
    }

    case 'all':
    default:
      return { startDate: '', endDate: '', wasCustomSwapped: false };
  }
}

export function formatStatementPresetLabel(
  filters: StatementFilterState,
  todayStr = isoDate()
): string {
  switch (filters.preset) {
    case 'today':
      return 'Today';
    case 'last_7':
      return 'Last 7 Days';
    case 'last_30':
      return 'Last 30 Days';
    case 'this_month':
      return 'This Month';
    case 'last_month':
      return 'Last Month';
    case 'month': {
      const [y, m] = (filters.selectedMonth || todayStr.slice(0, 7)).split('-').map(Number);
      if (!y || !m) return 'Month';
      return new Date(y, m - 1, 1).toLocaleString('en-IN', {
        month: 'short',
        year: 'numeric',
      });
    }
    case 'this_quarter':
      return 'This Quarter';
    case 'fy':
      return getFinancialYearLabel(todayStr);
    case 'this_year':
      return `Year ${todayStr.slice(0, 4)}`;
    case 'all':
      return 'All Time';
    case 'custom': {
      const { startDate, endDate } = resolveStatementDateRange(filters, todayStr);
      if (startDate && endDate) {
        return `${formatDDMMYYYY(startDate)} - ${formatDDMMYYYY(endDate)}`;
      }
      if (startDate) return `From ${formatDDMMYYYY(startDate)}`;
      if (endDate) return `Until ${formatDDMMYYYY(endDate)}`;
      return 'Custom Range';
    }
  }
}

export function countActiveStatementFilters(filters: StatementFilterState): number {
  let count = 0;
  if (filters.preset !== 'this_month') count++;
  if (filters.categories.length > 0) count++;
  if (filters.party !== 'all') count++;
  if (filters.account !== 'all') count++;
  if (filters.type !== 'all') count++;
  if (filters.kind !== 'all') count++;
  if (filters.receipt !== 'all') count++;
  if (filters.search.trim().length > 0) count++;
  if (filters.minAmount.trim() !== '' || filters.maxAmount.trim() !== '') count++;
  return count;
}

export function computeFilteredStatement(
  entries: Entry[],
  filters: StatementFilterState,
  todayStr = isoDate()
) {
  const { startDate, endDate, wasCustomSwapped } = resolveStatementDateRange(filters, todayStr);

  const selectedCatKeys = new Set(filters.categories.map(c => c.trim().toLowerCase()));
  const partyKey = filters.party !== 'all' ? filters.party.trim().toLowerCase() : '';

  const matchesLedgerScope = (e: Entry): boolean => {
    const entryCatKey = (e.category || 'General').trim().toLowerCase();
    if (selectedCatKeys.size > 0 && !selectedCatKeys.has(entryCatKey)) {
      return false;
    }
    if (partyKey && e.party.trim().toLowerCase() !== partyKey) {
      return false;
    }
    if (filters.account !== 'all' && e.account !== filters.account) {
      return false;
    }
    return true;
  };

  const searchQ = filters.search.trim().toLowerCase();
  const minAmt = filters.minAmount.trim() !== '' ? Number(filters.minAmount) : null;
  const maxAmt = filters.maxAmount.trim() !== '' ? Number(filters.maxAmount) : null;
  const hasValidMin = minAmt !== null && Number.isFinite(minAmt);
  const hasValidMax = maxAmt !== null && Number.isFinite(maxAmt);

  // Running ledger balance is exact when no partial row-level filters are hiding entries within the period.
  const hasLedgerBalance =
    filters.type === 'all' &&
    filters.kind === 'all' &&
    filters.receipt === 'all' &&
    !searchQ &&
    !hasValidMin &&
    !hasValidMax;

  const sortedChronological = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id - b.id
  );

  const openingBalance =
    hasLedgerBalance && startDate
      ? r2(
          sortedChronological
            .filter(e => e.date < startDate && matchesLedgerScope(e))
            .reduce((sum, e) => sum + (e.type === 'in' ? e.amount : -e.amount), 0)
        )
      : 0;

  let running = openingBalance;
  const chronologicalPeriodEntries: StatementEntryRow[] = [];

  for (const e of sortedChronological) {
    if (startDate && e.date < startDate) continue;
    if (endDate && e.date > endDate) continue;
    if (!matchesLedgerScope(e)) continue;
    if (filters.type !== 'all' && e.type !== filters.type) continue;

    const entryKind = e.kind === 'debt' ? 'debt' : 'regular';
    if (filters.kind !== 'all' && entryKind !== filters.kind) continue;

    if (filters.receipt === 'with' && !hasEntryReceipt(e)) continue;
    if (filters.receipt === 'without' && hasEntryReceipt(e)) continue;

    if (hasValidMin && minAmt !== null && e.amount < minAmt) continue;
    if (hasValidMax && maxAmt !== null && e.amount > maxAmt) continue;

    if (searchQ) {
      const kindLabel = getEntryKindLabel(e.type, entryKind);
      const haystack = `${e.party} ${e.category || 'General'} ${kindLabel} ${e.note || ''} ${e.account} ${e.amount}`.toLowerCase();
      if (!haystack.includes(searchQ)) continue;
    }

    if (hasLedgerBalance) {
      running = r2(running + (e.type === 'in' ? e.amount : -e.amount));
      chronologicalPeriodEntries.push({
        ...e,
        kind: entryKind,
        filteredRunningBalance: running,
      });
    } else {
      chronologicalPeriodEntries.push({ ...e, kind: entryKind });
    }
  }

  const totalIn = r2(
    chronologicalPeriodEntries
      .filter(e => e.type === 'in')
      .reduce((s, e) => s + e.amount, 0)
  );
  const totalOut = r2(
    chronologicalPeriodEntries
      .filter(e => e.type === 'out')
      .reduce((s, e) => s + e.amount, 0)
  );
  const netPeriod = r2(totalIn - totalOut);
  const closingBalance = hasLedgerBalance ? r2(openingBalance + netPeriod) : netPeriod;

  const displayEntries = [...chronologicalPeriodEntries];
  if (filters.sortBy === 'date_desc') {
    displayEntries.reverse();
  } else if (filters.sortBy === 'amount_desc') {
    displayEntries.sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date) || b.id - a.id);
  } else if (filters.sortBy === 'amount_asc') {
    displayEntries.sort((a, b) => a.amount - b.amount || b.date.localeCompare(a.date) || b.id - a.id);
  }

  return {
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
  };
}
