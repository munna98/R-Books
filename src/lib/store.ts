import {
  AppState,
  Entry,
  PartySummary,
  SubAccountRecord,
  SubAccountSummary,
} from './types';

export const DEFAULT_ACCOUNTS = ['Cash', 'Bank'];
export const STORAGE_KEY = 'rbooks-v2';
export const LEGACY_KEYS = ['rbooks-v1', 'khata-v1'];

export const QUICK_SUGGESTIONS = [
  'Owner / Myself',
  'Shop Sales',
  'Supplier Payment',
  'Customer Payment',
  'Tea & Snacks',
  'Rent & Bills',
];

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

export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function computeRunningBalances(entries: Entry[]): Entry[] {
  // Sort oldest to newest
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

function createEmptyPartySummary(name: string, phone = ''): PartySummary {
  const clean = name.trim();
  return {
    name: clean,
    key: clean.toLowerCase(),
    phone,
    totalIn: 0,
    totalOut: 0,
    net: 0,
    count: 0,
    lastDate: '',
    items: [],
    directIn: 0,
    directOut: 0,
    directNet: 0,
    directItems: [],
    subAccounts: [],
  };
}

function createEmptySubSummary(
  party: string,
  name: string,
  phone = ''
): SubAccountSummary {
  const clean = name.trim();
  return {
    name: clean,
    key: clean.toLowerCase(),
    party: party.trim(),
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
    items: Entry[];
  },
  e: Entry
): void {
  if (e.type === 'in') {
    target.totalIn += e.amount;
  } else {
    target.totalOut += e.amount;
  }
  target.net = r2(target.totalOut - target.totalIn);
  target.count += 1;
  if (!target.lastDate || e.date > target.lastDate) {
    target.lastDate = e.date;
  }
  target.items.push(e);
}

export function buildPartiesSummary(
  entries: Entry[],
  savedParties: { name: string; phone?: string }[] = [],
  savedSubAccounts: SubAccountRecord[] = []
): PartySummary[] {
  const map: Record<string, PartySummary> = {};
  const subMaps: Record<string, Record<string, SubAccountSummary>> = {};

  function ensureParty(name: string, phone = ''): PartySummary {
    const clean = name.trim() || 'General';
    const k = clean.toLowerCase();
    if (!map[k]) {
      map[k] = createEmptyPartySummary(clean, phone);
      subMaps[k] = {};
    } else if (phone && !map[k].phone) {
      map[k].phone = phone;
    }
    return map[k];
  }

  function ensureSubAccount(
    partySummary: PartySummary,
    subName: string,
    phone = ''
  ): SubAccountSummary {
    const cleanSub = subName.trim();
    const subKey = cleanSub.toLowerCase();
    const partySubs = subMaps[partySummary.key];
    if (!partySubs[subKey]) {
      partySubs[subKey] = createEmptySubSummary(partySummary.name, cleanSub, phone);
    } else if (phone && !partySubs[subKey].phone) {
      partySubs[subKey].phone = phone;
    }
    return partySubs[subKey];
  }

  // Initialize from saved parties
  savedParties.forEach(p => {
    if (p.name?.trim()) {
      ensureParty(p.name, p.phone || '');
    }
  });

  // Initialize from saved sub-accounts
  savedSubAccounts.forEach(sub => {
    if (sub.party?.trim() && sub.name?.trim()) {
      const parent = ensureParty(sub.party);
      ensureSubAccount(parent, sub.name, sub.phone || '');
    }
  });

  // Aggregate entries
  entries.forEach(e => {
    const partyName = (e.party || 'General').trim();
    const p = ensureParty(partyName);
    applyEntryTotals(p, e);

    const subName = (e.subAccount || '').trim();
    if (subName) {
      const sub = ensureSubAccount(p, subName);
      applyEntryTotals(sub, e);
    } else {
      if (e.type === 'in') {
        p.directIn += e.amount;
      } else {
        p.directOut += e.amount;
      }
      p.directNet = r2(p.directOut - p.directIn);
      p.directItems.push(e);
    }
  });

  Object.values(map).forEach(p => {
    p.subAccounts = Object.values(subMaps[p.key] || {}).sort(
      (a, b) =>
        b.count - a.count ||
        Math.abs(b.net) - Math.abs(a.net) ||
        a.name.localeCompare(b.name)
    );
  });

  return Object.values(map).sort((a, b) => {
    // Keep 'Owner / Myself' at the top if it exists
    if (a.key.includes('owner') || a.key.includes('myself')) return -1;
    if (b.key.includes('owner') || b.key.includes('myself')) return 1;
    return b.count - a.count || Math.abs(b.net) - Math.abs(a.net);
  });
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return makeDefault();
  try {
    // First try the new v2 storage
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed: AppState = JSON.parse(rawV2);
      if (Array.isArray(parsed.entries)) {
        return parsed;
      }
    }

    // Attempt migration from legacy storage keys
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

export function migrateLegacyState(old: any): AppState {
  const entries: Entry[] = [];
  const parties: { name: string; phone?: string }[] = [];

  if (Array.isArray(old.people)) {
    old.people.forEach((p: any) => {
      if (p.name) parties.push({ name: p.name, phone: p.phone || '' });
    });
  }

  // Migrate transactions
  if (Array.isArray(old.tx)) {
    old.tx.forEach((t: any) => {
      entries.push({
        id: t.id || Date.now() + Math.random(),
        type: t.k === 'in' ? 'in' : 'out',
        amount: Number(t.a) || 0,
        party: t.c || 'General',
        account: t.ac || 'Cash',
        date: t.d || isoDate(),
        note: t.note || '',
      });
    });
  }

  // Migrate loans
  if (Array.isArray(old.loans)) {
    old.loans.forEach((l: any) => {
      const isOut = l.k === 'gave' || l.k === 'paid';
      entries.push({
        id: l.id || Date.now() + Math.random(),
        type: isOut ? 'out' : 'in',
        amount: Number(l.a) || 0,
        party: l.p || 'General',
        account: l.ac || 'Cash',
        date: l.d || isoDate(),
        note: l.note || '',
      });
    });
  }

  // Sort chronologically
  entries.sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);

  return {
    entries,
    parties,
    subAccounts: [],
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
    parties: [
      { name: 'Owner / Myself' },
    ],
    subAccounts: [],
  };
}
