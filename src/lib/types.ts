export type TxKind = 'in' | 'out';
export type LoanKind = 'gave' | 'took' | 'got' | 'paid';

export interface Transaction {
  id: number;
  k: TxKind;
  a: number;
  c: string;
  ac: string;
  d: string; // ISO date YYYY-MM-DD
  note: string;
}

export interface Loan {
  id: number;
  k: LoanKind;
  p: string;   // person name
  a: number;
  ac: string;
  d: string;
  note: string;
}

export interface Person {
  k: string;   // lowercase key
  name: string;
  phone: string;
}

export interface CategoryMap {
  [name: string]: string; // name -> emoji
}

export interface Categories {
  in: CategoryMap;
  out: CategoryMap;
}

export interface AppState {
  accts: { n: string }[];
  tx: Transaction[];
  loans: Loan[];
  people: Person[];
  cats: Categories;
}

export interface PersonEntry {
  key: string;
  name: string;
  phone: string;
  net: number;
  items: Loan[];
}
