import {
  AppState,
  CategoryRecord,
  CategorySummary,
  Entry,
  EntryKind,
  EntryType,
  PartyRecord,
  PartySummary,
} from './types';

export const DEFAULT_ACCOUNTS = ['Cash', 'Bank'];
export const DEFAULT_CATEGORY = 'General';
export const STORAGE_KEY = 'rbooks-v4';
export const LEGACY_KEYS = ['rbooks-v3', 'rbooks-v2', 'rbooks-v1', 'khata-v1'];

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

export function getEntryKindLabel(type: EntryType, kind: EntryKind = 'regular'): string {
  if (kind === 'debt') {
    return type === 'out' ? 'Loan Given' : 'Loan Received';
  }
  return type === 'out' ? 'Expense' : 'Income';
}

/**
 * Sum receivables ("You'll Get") and payables ("You Owe") across non-owner accounts
 * using ONLY debt/loan entries (expenses & income do not create debt).
 */
export function computeReceivablesPayables(parties: PartySummary[]): {
  receivable: number;
  payable: number;
} {
  let receivable = 0;
  let payable = 0;
  for (const p of parties) {
    if (isOwnerParty(p.key)) continue;
    if (p.debtNet > 0.004) receivable += p.debtNet;
    else if (p.debtNet < -0.004) payable -= p.debtNet;
  }
  return { receivable: r2(receivable), payable: r2(payable) };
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
      kind: e.kind === 'debt' ? 'debt' : 'regular',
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
    regularIn: 0,
    regularOut: 0,
    debtIn: 0,
    debtOut: 0,
    net: 0,
    count: 0,
    lastDate: '',
    accountNames: [],
  };
}

function createEmptyPartySummary(name: string, phone = ''): PartySummary {
  const cleanName = name.trim();
  return {
    name: cleanName,
    key: cleanName.toLowerCase(),
    phone,
    totalIn: 0,
    totalOut: 0,
    regularIn: 0,
    regularOut: 0,
    debtIn: 0,
    debtOut: 0,
    debtNet: 0,
    groups: [],
    count: 0,
    lastDate: '',
    items: [],
  };
}

export function buildLedgerSummaries(
  entries: Entry[],
  savedCategories: CategoryRecord[] = [],
  savedParties: PartyRecord[] = []
): {
  categories: CategorySummary[];
  parties: PartySummary[];
} {
  const catMap: Record<string, CategorySummary> = {};
  const catAccountSets: Record<string, Set<string>> = {};

  const partyMap: Record<string, PartySummary> = {};
  const partyGroupSets: Record<string, Set<string>> = {};

  function ensureCategory(name: string): CategorySummary {
    const clean = name.trim() || DEFAULT_CATEGORY;
    const k = clean.toLowerCase();
    if (!catMap[k]) {
      catMap[k] = createEmptyCategorySummary(clean);
      catAccountSets[k] = new Set();
    }
    return catMap[k];
  }

  function ensureParty(name: string, phone = ''): PartySummary {
    const clean = name.trim() || 'General';
    const k = clean.toLowerCase();
    if (!partyMap[k]) {
      partyMap[k] = createEmptyPartySummary(clean, phone);
      partyGroupSets[k] = new Set();
    } else if (phone && !partyMap[k].phone) {
      partyMap[k].phone = phone;
    }
    return partyMap[k];
  }

  savedCategories.forEach(c => {
    if (c.name?.trim()) ensureCategory(c.name);
  });

  savedParties.forEach(p => {
    if (p.name?.trim()) ensureParty(p.name, p.phone || '');
  });

  entries.forEach(e => {
    const catName = (e.category || DEFAULT_CATEGORY).trim();
    const partyName = (e.party || 'General').trim();
    const kind: EntryKind = e.kind === 'debt' ? 'debt' : 'regular';

    const cat = ensureCategory(catName);
    const party = ensureParty(partyName);

    // Update Group totals
    if (e.type === 'in') {
      cat.totalIn = r2(cat.totalIn + e.amount);
      if (kind === 'debt') cat.debtIn = r2(cat.debtIn + e.amount);
      else cat.regularIn = r2(cat.regularIn + e.amount);
    } else {
      cat.totalOut = r2(cat.totalOut + e.amount);
      if (kind === 'debt') cat.debtOut = r2(cat.debtOut + e.amount);
      else cat.regularOut = r2(cat.regularOut + e.amount);
    }
    cat.net = r2(cat.totalIn - cat.totalOut);
    cat.count += 1;
    if (!cat.lastDate || e.date > cat.lastDate) cat.lastDate = e.date;
    catAccountSets[cat.key].add(party.name);

    // Update Account totals (separating normal Income/Expense from Debt/Loan)
    if (e.type === 'in') {
      party.totalIn = r2(party.totalIn + e.amount);
      if (kind === 'debt') party.debtIn = r2(party.debtIn + e.amount);
      else party.regularIn = r2(party.regularIn + e.amount);
    } else {
      party.totalOut = r2(party.totalOut + e.amount);
      if (kind === 'debt') party.debtOut = r2(party.debtOut + e.amount);
      else party.regularOut = r2(party.regularOut + e.amount);
    }
    party.debtNet = r2(party.debtOut - party.debtIn);
    party.count += 1;
    if (!party.lastDate || e.date > party.lastDate) party.lastDate = e.date;
    partyGroupSets[party.key].add(cat.name);
    party.items.push({ ...e, kind });
  });

  const categories = Object.values(catMap)
    .map(cat => ({
      ...cat,
      accountNames: Array.from(catAccountSets[cat.key] || []).sort((a, b) =>
        a.localeCompare(b)
      ),
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        Math.abs(b.net) - Math.abs(a.net) ||
        a.name.localeCompare(b.name)
    );

  const parties = Object.values(partyMap)
    .map(p => ({
      ...p,
      groups: Array.from(partyGroupSets[p.key] || []).sort((a, b) =>
        a.localeCompare(b)
      ),
    }))
    .sort((a, b) => {
      const aOwner = isOwnerParty(a.key);
      const bOwner = isOwnerParty(b.key);
      if (aOwner !== bOwner) return aOwner ? -1 : 1;
      return (
        Math.abs(b.debtNet) - Math.abs(a.debtNet) ||
        b.count - a.count ||
        a.name.localeCompare(b.name)
      );
    });

  return { categories, parties };
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return makeDefault();
  try {
    const rawV4 = localStorage.getItem(STORAGE_KEY);
    if (rawV4) {
      const parsed: AppState = JSON.parse(rawV4);
      if (Array.isArray(parsed.entries) && Array.isArray(parsed.categories)) {
        return {
          entries: parsed.entries.map(e => ({
            ...e,
            kind: e.kind === 'debt' ? 'debt' : 'regular',
          })),
          categories: parsed.categories,
          parties: Array.isArray(parsed.parties) ? parsed.parties : [],
        };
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
  category?: string;
  name?: string;
  phone?: string;
}

interface LegacyEntry {
  id?: number | string;
  type?: string;
  kind?: string;
  amount?: number | string;
  category?: string;
  party?: string;
  subAccount?: string;
  account?: string;
  date?: string;
  note?: string;
  receiptPath?: string;
  receiptLocalKey?: string;
  receiptName?: string;
  receiptMimeType?: string;
  receiptSize?: number;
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
  categories?: Array<{ name?: string }>;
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

  function addPartyRec(name: string, phone = '') {
    const clean = name.trim() || 'General';
    const key = clean.toLowerCase();
    const cleanPhone = phone.trim();
    const existing = partiesMap.get(key);
    if (!existing) {
      partiesMap.set(key, { name: clean, phone: cleanPhone });
    } else if (cleanPhone && !existing.phone) {
      partiesMap.set(key, { ...existing, phone: cleanPhone });
    }
    return partiesMap.get(key)!.name;
  }

  // Migrate rbooks-v3 or rbooks-v2 format
  if (Array.isArray(old.entries)) {
    if (Array.isArray(old.categories)) {
      old.categories.forEach(c => {
        if (c.name) addCat(c.name);
      });
    }
    if (Array.isArray(old.subAccounts) && old.subAccounts.length > 0) {
      old.subAccounts.forEach(sub => {
        if (sub.party) addCat(sub.party);
        if (sub.name) addPartyRec(sub.name, sub.phone || '');
      });
    }
    if (Array.isArray(old.parties)) {
      old.parties.forEach(p => {
        if (p.category) addCat(p.category);
        if (p.name) addPartyRec(p.name, p.phone || '');
      });
    }

    old.entries.forEach(e => {
      const hasSub = Boolean(e.subAccount && String(e.subAccount).trim());
      const catRaw = e.category
        ? String(e.category).trim()
        : hasSub
        ? String(e.party || DEFAULT_CATEGORY).trim()
        : DEFAULT_CATEGORY;
      const partyRaw = hasSub
        ? String(e.subAccount).trim()
        : String(e.party || 'General').trim();

      const cat = addCat(catRaw);
      const party = addPartyRec(partyRaw);
      const kind: EntryKind =
        e.kind === 'regular' ? 'regular' : e.kind === 'debt' ? 'debt' : 'debt';

      entries.push({
        id: Number(e.id) || Date.now() + Math.random(),
        type: e.type === 'in' ? 'in' : 'out',
        kind,
        amount: Number(e.amount) || 0,
        category: cat,
        party,
        account: e.account || 'Cash',
        date: e.date || isoDate(),
        note: e.note || '',
        ...(e.receiptPath ? { receiptPath: e.receiptPath } : {}),
        ...(e.receiptLocalKey ? { receiptLocalKey: e.receiptLocalKey } : {}),
        ...(e.receiptName ? { receiptName: e.receiptName } : {}),
        ...(e.receiptMimeType ? { receiptMimeType: e.receiptMimeType } : {}),
        ...(e.receiptSize ? { receiptSize: e.receiptSize } : {}),
      });
    });
  } else {
    // Migrate v1 format (separate tx = regular, loans = debt)
    if (Array.isArray(old.people)) {
      old.people.forEach(p => {
        if (p.name) addPartyRec(p.name, p.phone || '');
      });
    }

    if (Array.isArray(old.tx)) {
      old.tx.forEach(t => {
        const cat = addCat(t.c || DEFAULT_CATEGORY);
        const party = addPartyRec(t.c || 'General');
        entries.push({
          id: Number(t.id) || Date.now() + Math.random(),
          type: t.k === 'in' ? 'in' : 'out',
          kind: 'regular',
          amount: Number(t.a) || 0,
          category: cat,
          party,
          account: t.ac || 'Cash',
          date: t.d || isoDate(),
          note: t.note || '',
        });
      });
    }

    if (Array.isArray(old.loans)) {
      old.loans.forEach(l => {
        const isOut = l.k === 'gave' || l.k === 'paid';
        const cat = addCat(DEFAULT_CATEGORY);
        const party = addPartyRec(l.p || 'General');
        entries.push({
          id: Number(l.id) || Date.now() + Math.random(),
          type: isOut ? 'out' : 'in',
          kind: 'debt',
          amount: Number(l.a) || 0,
          category: cat,
          party,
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
    parties: [{ name: 'Owner / Myself' }],
  };
}
