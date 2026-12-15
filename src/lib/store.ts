import {
  AppState,
  CategoryRecord,
  CategorySummary,
  Entry,
  PartyRecord,
  PartySummary,
} from './types';

export const DEFAULT_ACCOUNTS = ['Cash', 'Bank'];
export const DEFAULT_CATEGORY = 'General';
export const STORAGE_KEY = 'rbooks-v3';
export const LEGACY_KEYS = ['rbooks-v2', 'rbooks-v1', 'khata-v1'];

export function isoDate(d = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

/**
 * Format date string (YYYY-MM-DD or Date object) into DD-MM-YYYY format across the app.
 * e.g. "2026-11-30" -> "30-11-2026"
 */
export function formatDDMMYYYY(d?: string | Date | null): string {
  if (!d) return '';
  if (typeof d === 'string') {
    const trimmed = d.trim();
    const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return `${match[3]}-${match[2]}-${match[1]}`;
    }
    if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
      return trimmed;
    }
    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      const day = String(parsed.getDate()).padStart(2, '0');
      const month = String(parsed.getMonth() + 1).padStart(2, '0');
      const year = parsed.getFullYear();
      return `${day}-${month}-${year}`;
    }
    return trimmed;
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
}

export function inr(n: number): string {
  return '₹' + Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function isOwnerParty(partyKey: string): boolean {
  return partyKey.includes('owner') || partyKey.includes('myself');
}

/**
 * Sum receivables ("You'll Get") and payables ("You Owe") across non-owner parties.
 */
export function computeReceivablesPayables(parties: PartySummary[]): {
  receivable: number;
  payable: number;
} {
  let receivable = 0;
  let payable = 0;
  for (const p of parties) {
    if (isOwnerParty(p.key)) continue;
    if (p.net > 0.004) receivable += p.net;
    else if (p.net < -0.004) payable -= p.net;
  }
  return { receivable, payable };
}

/** Strip non-numeric characters and keep at most one decimal point. */
export function sanitizeAmountInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const dotIdx = cleaned.indexOf('.');
  if (dotIdx === -1) return cleaned;
  return (
    cleaned.slice(0, dotIdx + 1) +
    cleaned.slice(dotIdx + 1).replace(/\./g, '').slice(0, 2)
  );
}

/** Format a sanitized numeric string using Indian grouping (e.g. "2500" -> "2,500"). */
export function formatIndianAmountInput(rawNumeric: string): string {
  if (!rawNumeric) return '';
  const hasDot = rawNumeric.includes('.');
  const [intRaw, decRaw = ''] = rawNumeric.split('.');
  let formattedInt = '';
  if (intRaw) {
    const stripped = intRaw.replace(/^0+(?=\d)/, '');
    if (stripped.length <= 3) {
      formattedInt = stripped;
    } else {
      const lastThree = stripped.slice(-3);
      const rest = stripped.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      formattedInt = `${rest},${lastThree}`;
    }
  } else if (hasDot) {
    formattedInt = '0';
  }
  return hasDot ? `${formattedInt}.${decRaw}` : formattedInt;
}

export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeRunningBalances(entries: Entry[]): Entry[] {
  const sorted = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || a.id - b.id
  );

  let running = 0;
  return sorted.map(e => {
    running += e.type === 'in' ? e.amount : -e.amount;
    return {
      ...e,
      runningBalance: r2(running),
    };
  });
}

function createEmptyCategorySummary(name: string): CategorySummary {
  const clean = name.trim() || DEFAULT_CATEGORY;
  return {
    name: clean,
    key: clean.toLowerCase(),
    totalIn: 0,
    totalOut: 0,
    net: 0,
    count: 0,
    lastDate: '',
    parties: [],
  };
}

function createEmptyPartySummary(
  category: string,
  name: string,
  phone = ''
): PartySummary {
  const cleanCat = category.trim() || DEFAULT_CATEGORY;
  const cleanName = name.trim();
  const categoryKey = cleanCat.toLowerCase();
  const key = cleanName.toLowerCase();
  return {
    name: cleanName,
    key,
    category: cleanCat,
    categoryKey,
    compositeKey: `${categoryKey}::${key}`,
    phone,
    totalIn: 0,
    totalOut: 0,
    net: 0,
    count: 0,
    lastDate: '',
    items: [],
  };
}

function applyEntryTotals(
  target: {
    totalIn: number;
    totalOut: number;
    net: number;
    count: number;
    lastDate: string;
    items?: Entry[];
  },
  e: Entry
): void {
  if (e.type === 'in') {
    target.totalIn = r2(target.totalIn + e.amount);
  } else {
    target.totalOut = r2(target.totalOut + e.amount);
  }
  target.net = r2(target.totalOut - target.totalIn);
  target.count += 1;
  if (!target.lastDate || e.date > target.lastDate) {
    target.lastDate = e.date;
  }
  if (target.items) {
    target.items.push(e);
  }
}

export function buildCategoriesSummary(
  entries: Entry[],
  savedCategories: CategoryRecord[] = [],
  savedParties: PartyRecord[] = []
): CategorySummary[] {
  const catMap: Record<string, CategorySummary> = {};
  const partyMaps: Record<string, Record<string, PartySummary>> = {};

  function ensureCategory(name: string): CategorySummary {
    const clean = name.trim() || DEFAULT_CATEGORY;
    const k = clean.toLowerCase();
    if (!catMap[k]) {
      catMap[k] = createEmptyCategorySummary(clean);
      partyMaps[k] = {};
    }
    return catMap[k];
  }

  function ensureParty(
    categoryName: string,
    partyName: string,
    phone = ''
  ): PartySummary {
    const cat = ensureCategory(categoryName);
    const cleanParty = partyName.trim() || 'General';
    const pKey = cleanParty.toLowerCase();
    const catParties = partyMaps[cat.key];
    if (!catParties[pKey]) {
      catParties[pKey] = createEmptyPartySummary(cat.name, cleanParty, phone);
    } else if (phone && !catParties[pKey].phone) {
      catParties[pKey].phone = phone;
    }
    return catParties[pKey];
  }

  // Initialize from saved categories
  savedCategories.forEach(c => {
    if (c.name?.trim()) {
      ensureCategory(c.name);
    }
  });

  // Initialize from saved parties
  savedParties.forEach(p => {
    if (p.name?.trim()) {
      ensureParty(p.category || DEFAULT_CATEGORY, p.name, p.phone || '');
    }
  });

  // Aggregate entries (entries belong to parties under categories)
  entries.forEach(e => {
    const catName = (e.category || DEFAULT_CATEGORY).trim();
    const partyName = (e.party || 'General').trim();
    const cat = ensureCategory(catName);
    const party = ensureParty(cat.name, partyName);
    applyEntryTotals(cat, e);
    applyEntryTotals(party, e);
  });

  Object.values(catMap).forEach(cat => {
    cat.parties = Object.values(partyMaps[cat.key] || {}).sort((a, b) => {
      if (a.key.includes('owner') || a.key.includes('myself')) return -1;
      if (b.key.includes('owner') || b.key.includes('myself')) return 1;
      return (
        b.count - a.count ||
        Math.abs(b.net) - Math.abs(a.net) ||
        a.name.localeCompare(b.name)
      );
    });
  });

  return Object.values(catMap).sort(
    (a, b) =>
      b.count - a.count ||
      Math.abs(b.net) - Math.abs(a.net) ||
      a.name.localeCompare(b.name)
  );
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return makeDefault();
  try {
    const rawV3 = localStorage.getItem(STORAGE_KEY);
    if (rawV3) {
      const parsed: AppState = JSON.parse(rawV3);
      if (Array.isArray(parsed.entries) && Array.isArray(parsed.categories)) {
        return parsed;
      }
    }

    for (const key of LEGACY_KEYS) {
      const rawOld = localStorage.getItem(key);
      if (rawOld) {
        const oldState = JSON.parse(rawOld);
        const migrated = migrateLegacyState(oldState);
        saveState(migrated);
        return migrated;
      }
    }

    return makeDefault();
  } catch {
    return makeDefault();
  }
}

interface LegacySubAccount {
  party?: string;
  name?: string;
  phone?: string;
}

interface LegacyParty {
  name?: string;
  phone?: string;
}

interface LegacyEntry {
  id?: number | string;
  type?: string;
  amount?: number | string;
  party?: string;
  subAccount?: string;
  account?: string;
  date?: string;
  note?: string;
}

interface LegacyTx {
  id?: number | string;
  k?: string;
  a?: number | string;
  c?: string;
  ac?: string;
  d?: string;
  note?: string;
}

interface LegacyLoan {
  id?: number | string;
  k?: string;
  a?: number | string;
  p?: string;
  ac?: string;
  d?: string;
  note?: string;
}

interface LegacyStateShape {
  entries?: LegacyEntry[];
  parties?: LegacyParty[];
  subAccounts?: LegacySubAccount[];
  people?: LegacyParty[];
  tx?: LegacyTx[];
  loans?: LegacyLoan[];
}

export function migrateLegacyState(raw: unknown): AppState {
  const old = (raw && typeof raw === 'object' ? raw : {}) as LegacyStateShape;
  const entries: Entry[] = [];
  const categoriesMap = new Map<string, CategoryRecord>();
  const partiesMap = new Map<string, PartyRecord>();

  function addCat(name: string) {
    const clean = name.trim() || DEFAULT_CATEGORY;
    const k = clean.toLowerCase();
    if (!categoriesMap.has(k)) {
      categoriesMap.set(k, { name: clean });
    }
    return categoriesMap.get(k)!.name;
  }

  function addPartyRec(category: string, name: string, phone = '') {
    const cat = addCat(category);
    const clean = name.trim() || 'General';
    const key = `${cat.toLowerCase()}::${clean.toLowerCase()}`;
    if (!partiesMap.has(key)) {
      partiesMap.set(key, { category: cat, name: clean, phone });
    }
    return { cat, party: partiesMap.get(key)!.name };
  }

  // Migrate rbooks-v2 format (entries, parties, subAccounts)
  if (Array.isArray(old.entries)) {
    if (Array.isArray(old.subAccounts) && old.subAccounts.length > 0) {
      old.subAccounts.forEach(sub => {
        if (sub.party && sub.name) {
          addPartyRec(sub.party, sub.name, sub.phone || '');
        }
      });
    }
    if (Array.isArray(old.parties)) {
      old.parties.forEach(p => {
        if (p.name) {
          addPartyRec(DEFAULT_CATEGORY, p.name, p.phone || '');
        }
      });
    }
    old.entries.forEach(e => {
      const hasSub = Boolean(e.subAccount && String(e.subAccount).trim());
      const cat = hasSub ? String(e.party || DEFAULT_CATEGORY).trim() : DEFAULT_CATEGORY;
      const partyName = hasSub
        ? String(e.subAccount).trim()
        : String(e.party || 'General').trim();
      const resolved = addPartyRec(cat, partyName);
      entries.push({
        id: Number(e.id) || Date.now() + Math.random(),
        type: e.type === 'in' ? 'in' : 'out',
        amount: Number(e.amount) || 0,
        category: resolved.cat,
        party: resolved.party,
        account: e.account || 'Cash',
        date: e.date || isoDate(),
        note: e.note || '',
      });
    });
  } else {
    // Migrate v1 format
    if (Array.isArray(old.people)) {
      old.people.forEach(p => {
        if (p.name) addPartyRec(DEFAULT_CATEGORY, p.name, p.phone || '');
      });
    }

    if (Array.isArray(old.tx)) {
      old.tx.forEach(t => {
        const resolved = addPartyRec(DEFAULT_CATEGORY, t.c || 'General');
        entries.push({
          id: Number(t.id) || Date.now() + Math.random(),
          type: t.k === 'in' ? 'in' : 'out',
          amount: Number(t.a) || 0,
          category: resolved.cat,
          party: resolved.party,
          account: t.ac || 'Cash',
          date: t.d || isoDate(),
          note: t.note || '',
        });
      });
    }

    if (Array.isArray(old.loans)) {
      old.loans.forEach(l => {
        const isOut = l.k === 'gave' || l.k === 'paid';
        const resolved = addPartyRec(DEFAULT_CATEGORY, l.p || 'General');
        entries.push({
          id: Number(l.id) || Date.now() + Math.random(),
          type: isOut ? 'out' : 'in',
          amount: Number(l.a) || 0,
          category: resolved.cat,
          party: resolved.party,
          account: l.ac || 'Cash',
          date: l.d || isoDate(),
          note: l.note || '',
        });
      });
    }
  }

  if (categoriesMap.size === 0) {
    addCat(DEFAULT_CATEGORY);
  }

  entries.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  return {
    entries,
    categories: Array.from(categoriesMap.values()),
    parties: Array.from(partiesMap.values()),
  };
}

export function saveState(s: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {}
}

export function makeDefault(): AppState {
  return {
    entries: [],
    categories: [{ name: DEFAULT_CATEGORY }],
    parties: [{ category: DEFAULT_CATEGORY, name: 'Owner / Myself' }],
  };
}
