export type EntryType = 'in' | 'out'; // 'in' = Cash In (+), 'out' = Cash Out (-)

export interface Entry {
  id: number;
  type: EntryType;
  amount: number;
  category: string;    // Parent category name (e.g. "General", "Suppliers", "Customers")
  party: string;       // Party name under the category (entries belong to parties only)
  account: string;     // 'Cash' | 'Bank'
  date: string;        // ISO date YYYY-MM-DD
  note?: string;
  receiptPath?: string;
  receiptLocalKey?: string;
  receiptName?: string;
  receiptMimeType?: string;
  receiptSize?: number;
  runningBalance?: number;
}

export interface CategoryRecord {
  name: string;
}

export interface PartyRecord {
  category: string;
  name: string;
  phone?: string;
}

export interface PartySummary {
  name: string;
  key: string;          // lowercase party name
  category: string;
  categoryKey: string;  // lowercase category name
  compositeKey: string; // `${categoryKey}::${key}`
  phone?: string;
  totalIn: number;
  totalOut: number;
  net: number;          // totalOut - totalIn: > 0 means they owe business; < 0 means business owes them
  count: number;
  lastDate: string;
  items: Entry[];
}

export interface CategorySummary {
  name: string;
  key: string;          // lowercase category name
  totalIn: number;      // Combined Cash received across all parties in this category
  totalOut: number;     // Combined Cash paid across all parties in this category
  net: number;          // Combined net (totalOut - totalIn)
  count: number;        // Total entry count across all parties in this category
  lastDate: string;
  parties: PartySummary[];
}

export interface AppState {
  entries: Entry[];
  categories: CategoryRecord[];
  parties: PartyRecord[];
  // Legacy fields kept for seamless migration
  subAccounts?: unknown[];
  tx?: unknown[];
  loans?: unknown[];
  people?: unknown[];
  cats?: unknown;
  accts?: unknown[];
}
