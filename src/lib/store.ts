import { AppState, Entry, PartySummary } from './types';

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

export function buildPartiesSummary(
  entries: Entry[],
  savedParties: { name: string; phone?: string }[] = []
): PartySummary[] {
  const map: Record<string, PartySummary> = {};

  // Initialize from saved parties
  savedParties.forEach(p => {
    const k = p.name.trim().toLowerCase();
    map[k] = {
      name: p.name.trim(),
      key: k,
      phone: p.phone,
      totalIn: 0,
      totalOut: 0,
      net: 0,
      count: 0,
      lastDate: '',
      items: [],
    };
  });

  // Aggregate entries
  entries.forEach(e => {
    const partyName = (e.party || 'General').trim();
    const k = partyName.toLowerCase();
    if (!map[k]) {
      map[k] = {
        name: partyName,
        key: k,
        phone: '',
        totalIn: 0,
        totalOut: 0,
        net: 0,
        count: 0,
        lastDate: e.date,
        items: [],
      };
    }
    const p = map[k];
    if (e.type === 'in') {
      p.totalIn += e.amount;
    } else {
      p.totalOut += e.amount;
    }
    p.net = r2(p.totalOut - p.totalIn);
    p.count += 1;
    if (!p.lastDate || e.date > p.lastDate) {
      p.lastDate = e.date;
    }
    p.items.push(e);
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
  };
}
