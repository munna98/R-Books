export type EntryType = 'in' | 'out'; // 'in' = Cash In (+), 'out' = Cash Out (-)

export interface Entry {
  id: number;
  type: EntryType;
  amount: number;
  party: string;       // Name / Reason (e.g. "Owner / Myself", "Sharmaji", "Tea", "Sales")
  subAccount?: string; // Optional sub-account name under party ('' = direct parent entry)
  account: string;     // 'Cash' | 'Bank'
  date: string;        // ISO date YYYY-MM-DD
  note?: string;
  runningBalance?: number;
}

export interface SubAccountRecord {
  party: string;
  name: string;
  phone?: string;
}

export interface SubAccountSummary {
  name: string;
  key: string;
  party: string;
  phone?: string;
  totalIn: number;
  totalOut: number;
  net: number;         // totalOut - totalIn: > 0 means they owe business; < 0 means business owes them
  count: number;
  lastDate: string;
  items: Entry[];
}

export interface PartySummary {
  name: string;
  key: string;
  phone?: string;
  totalIn: number;     // Combined Cash received (direct + all sub-accounts)
  totalOut: number;    // Combined Cash paid (direct + all sub-accounts)
  net: number;         // Combined net (totalOut - totalIn)
  count: number;
  lastDate: string;
  items: Entry[];
  directIn: number;
  directOut: number;
  directNet: number;
  directItems: Entry[];
  subAccounts: SubAccountSummary[];
}

export interface AppState {
  entries: Entry[];
  parties: { name: string; phone?: string }[];
  subAccounts?: SubAccountRecord[];
  // Legacy fields kept for seamless migration
  tx?: any[];
  loans?: any[];
  people?: any[];
  cats?: any;
  accts?: any[];
}
