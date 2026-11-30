export type EntryType = 'in' | 'out'; // 'in' = Cash In (+), 'out' = Cash Out (-)

export interface Entry {
  id: number;
  type: EntryType;
  amount: number;
  party: string;       // Name / Reason (e.g. "Owner / Myself", "Sharmaji", "Tea", "Sales")
  account: string;     // 'Cash' | 'Bank'
  date: string;        // ISO date YYYY-MM-DD
  note?: string;
  runningBalance?: number;
}

export interface PartySummary {
  name: string;
  key: string;
  phone?: string;
  totalIn: number;     // Cash received by business from this party / reason
  totalOut: number;    // Cash paid by business to this party / reason
  net: number;         // totalOut - totalIn: > 0 means they owe business; < 0 means business owes them
  count: number;
  lastDate: string;
  items: Entry[];
}

export interface AppState {
  entries: Entry[];
  parties: { name: string; phone?: string }[];
  // Legacy fields kept for seamless migration
  tx?: any[];
  loans?: any[];
  people?: any[];
  cats?: any;
  accts?: any[];
}
