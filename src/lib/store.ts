import { AppState, Categories, PersonEntry, Loan } from './types';

export const DEFAULT_CATS: Categories = {
  in: { Salary: '💼', Business: '🏪', Gift: '🎁', Other: '✨' },
  out: { Food: '🍛', Rent: '🏠', Travel: '🚌', Bills: '💡', Shopping: '🛍️', Health: '💊', Other: '📦' },
};

export const DEFAULT_ACCOUNTS = ['Cash', 'Bank'];

export const STORAGE_KEY = 'khata-v1';

export const LOAN_LABELS: Record<string, string> = {
  gave: 'I lent money', took: 'I borrowed money', got: 'Received repayment', paid: 'I repaid',
};
export const LOAN_SHORT: Record<string, string> = {
  gave: 'Lent', took: 'Borrowed', got: 'Received back', paid: 'Repaid',
};

export const EMOJI_GRID = [
  '🍛','☕','🛒','🏠','💡','🚌','⛽','💊','🎬','🎁','📱','👕',
  '📚','✈️','💼','🏪','💰','📈','🧾','🛠️','🐾','💇','🍼','🙏',
  '🚗','✨','📦','🏷️',
];

/** Pad to local ISO date */
export function isoDate(d = new Date()): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}

export function inr(n: number): string {
  return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function sum(arr: { k: string; a: number }[], k: string): number {
  return arr.filter(t => t.k === k).reduce((s, t) => s + t.a, 0);
}

export function bal(arr: { k: string; a: number }[]): number {
  return sum(arr, 'in') - sum(arr, 'out');
}

export function loanContrib(l: Loan): number {
  return l.k === 'gave' || l.k === 'paid' ? l.a : -l.a;
}

export function buildPeopleList(state: AppState): PersonEntry[] {
  const m: Record<string, PersonEntry> = {};
  state.people.forEach(p => {
    m[p.k] = { key: p.k, name: p.name, phone: p.phone || '', net: 0, items: [] };
  });
  [...state.loans]
    .sort((a, b) => a.d.localeCompare(b.d) || a.id - b.id)
    .forEach(l => {
      const x = m[l.p.toLowerCase()];
      if (x) { x.net += loanContrib(l); x.items.push(l); }
    });
  return Object.values(m).sort(
    (a, b) => Math.abs(b.net) - Math.abs(a.net) || a.name.localeCompare(b.name)
  );
}

export function loadState(): AppState {
  if (typeof window === 'undefined') return makeDefault();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefault();
    const s: AppState = JSON.parse(raw);
    // back-compat
    if (!s.cats) s.cats = DEFAULT_CATS;
    if (!s.loans) s.loans = [];
    if (!s.people) s.people = [];
    if (!s.accts) s.accts = [{ n: 'Cash' }, { n: 'Bank' }];
    // ensure people exist for all loan counterparties
    s.loans.forEach(l => {
      const k = l.p.toLowerCase();
      if (!s.people.some(p => p.k === k)) s.people.push({ k, name: l.p, phone: '' });
    });
    // fix unknown accounts
    s.tx.forEach(t => { if (!DEFAULT_ACCOUNTS.includes(t.ac)) t.ac = 'Bank'; });
    return s;
  } catch {
    return makeDefault();
  }
}

export function saveState(s: AppState): void {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch {}
}

function makeDefault(): AppState {
  return {
    accts: [{ n: 'Cash' }, { n: 'Bank' }],
    tx: [],
    loans: [],
    people: [],
    cats: { ...DEFAULT_CATS },
  };
}
