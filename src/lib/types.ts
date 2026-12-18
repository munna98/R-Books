export type EntryType = 'in' | 'out'; // 'in' = Money In (+), 'out' = Money Out (-)

// 'regular' = Normal Income / Expense (no loan/debt balance)
// 'debt'    = Loan / Debt (affects Who Owes Whom balance)
export type EntryKind = 'regular' | 'debt';

export interface Entry {
  id: number;
  type: EntryType;
  kind: EntryKind;
  amount: number;
  category: string;    // Transaction group (e.g. "Home", "Business", "General")
  party: string;       // Standalone Account / Person name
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
  name: string;
  phone?: string;
}

export interface PartySummary {
  name: string;
  key: string;          // lowercase account name (unique)
  phone?: string;
  totalIn: number;      // All Money IN with this account
  totalOut: number;     // All Money OUT with this account
  regularIn: number;    // Normal Income with this account
  regularOut: number;   // Normal Expenses paid to this account
  debtIn: number;       // Loan / Debt received or repaid from this account
  debtOut: number;      // Loan / Debt given or paid back to this account
  debtNet: number;      // debtOut - debtIn: > 0 means they owe you; < 0 means you owe them
  groups: string[];     // Distinct transaction groups used with this account
  count: number;
  lastDate: string;
  items: Entry[];
}

export interface CategorySummary {
  name: string;
  key: string;          // lowercase group name
  totalIn: number;      // Combined Money IN in this group
  totalOut: number;     // Combined Money OUT in this group
  regularIn: number;    // Income in this group
  regularOut: number;   // Expenses in this group
  debtIn: number;       // Loan / Debt IN in this group
  debtOut: number;      // Loan / Debt OUT in this group
  net: number;          // totalIn - totalOut
  count: number;        // Total entry count in this group
  lastDate: string;
  accountNames: string[];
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
