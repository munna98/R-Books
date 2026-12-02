import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Entry, EntryType, SubAccountRecord } from './types';

export const RBOOK_TABLES = {
  ENTRIES: 'rbook_entries',
  PARTIES: 'rbook_parties',
  SUB_ACCOUNTS: 'rbook_sub_accounts',
} as const;

export interface DbEntryRow {
  id: number;
  type: EntryType;
  amount: number;
  party: string;
  sub_account?: string | null;
  account: string;
  date: string;
  note: string | null;
  created_at?: string;
}

export interface DbPartyRow {
  id: number;
  name: string;
  phone: string | null;
  created_at?: string;
}

export interface DbSubAccountRow {
  id: number;
  party_name: string;
  name: string;
  phone: string | null;
  created_at?: string;
}

const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
const supabaseAnonKey = (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('your-project-id')
);

let client: SupabaseClient | null = null;
if (isSupabaseConfigured) {
  client = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}

export const supabase = client;

// Supabase API Helper functions for rbook_entries and rbook_parties

export async function fetchEntriesFromDb(): Promise<Entry[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from(RBOOK_TABLES.ENTRIES)
    .select('*')
    .order('date', { ascending: true })
    .order('id', { ascending: true });

  if (error) {
    console.error('Error fetching rbook_entries from Supabase:', error.message);
    throw error;
  }

  return (data || []).map((row: DbEntryRow) => ({
    id: Number(row.id),
    type: row.type,
    amount: Number(row.amount),
    party: row.party,
    subAccount: (row.sub_account || '').trim(),
    account: row.account || 'Cash',
    date: row.date,
    note: row.note || '',
  }));
}

export async function fetchPartiesFromDb(): Promise<{ name: string; phone?: string }[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from(RBOOK_TABLES.PARTIES)
    .select('name, phone')
    .order('name', { ascending: true });

  if (error) {
    console.error('Error fetching rbook_parties from Supabase:', error.message);
    throw error;
  }

  return (data || []).map((row: { name: string; phone: string | null }) => ({
    name: row.name,
    phone: row.phone || '',
  }));
}

export async function fetchSubAccountsFromDb(): Promise<SubAccountRecord[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from(RBOOK_TABLES.SUB_ACCOUNTS)
    .select('party_name, name, phone')
    .order('name', { ascending: true });

  if (error) {
    // Allow app to keep running if DB hasn't run the sub-accounts migration yet
    console.warn('Could not fetch rbook_sub_accounts from Supabase:', error.message);
    return [];
  }

  return (data || []).map((row: { party_name: string; name: string; phone: string | null }) => ({
    party: row.party_name,
    name: row.name,
    phone: row.phone || '',
  }));
}

export async function insertEntryIntoDb(
  entry: Omit<Entry, 'id' | 'runningBalance'>
): Promise<Entry> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanSub = (entry.subAccount || '').trim();
  const payload: Record<string, unknown> = {
    type: entry.type,
    amount: entry.amount,
    party: entry.party.trim(),
    account: entry.account || 'Cash',
    date: entry.date,
    note: entry.note || '',
  };
  if (cleanSub) {
    payload.sub_account = cleanSub;
  }

  const { data, error } = await supabase
    .from(RBOOK_TABLES.ENTRIES)
    .insert([payload])
    .select()
    .single();

  if (error) {
    console.error('Error inserting into rbook_entries:', error.message);
    throw error;
  }

  const row = data as DbEntryRow;
  return {
    id: Number(row.id),
    type: row.type,
    amount: Number(row.amount),
    party: row.party,
    subAccount: (row.sub_account || '').trim(),
    account: row.account,
    date: row.date,
    note: row.note || '',
  };
}

export async function updateEntryInDb(
  id: number,
  fields: Partial<Omit<Entry, 'id' | 'runningBalance'>>
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const updatePayload: Record<string, unknown> = {};
  if (fields.type !== undefined) updatePayload.type = fields.type;
  if (fields.amount !== undefined) updatePayload.amount = fields.amount;
  if (fields.party !== undefined) updatePayload.party = fields.party.trim();
  if (fields.subAccount !== undefined) updatePayload.sub_account = fields.subAccount.trim();
  if (fields.account !== undefined) updatePayload.account = fields.account;
  if (fields.date !== undefined) updatePayload.date = fields.date;
  if (fields.note !== undefined) updatePayload.note = fields.note;
  updatePayload.updated_at = new Date().toISOString();

  const { error } = await supabase
    .from(RBOOK_TABLES.ENTRIES)
    .update(updatePayload)
    .eq('id', id);

  if (error) {
    console.error(`Error updating rbook_entries id ${id}:`, error.message);
    throw error;
  }
}

export async function deleteEntryFromDb(id: number): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const { error } = await supabase
    .from(RBOOK_TABLES.ENTRIES)
    .delete()
    .eq('id', id);

  if (error) {
    console.error(`Error deleting from rbook_entries id ${id}:`, error.message);
    throw error;
  }
}

export async function upsertPartyInDb(name: string, phone = ''): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const trimmed = name.trim();
  if (!trimmed) return;

  const { error } = await supabase
    .from(RBOOK_TABLES.PARTIES)
    .upsert(
      {
        name: trimmed,
        phone: phone.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'name' }
    );

  if (error) {
    console.error('Error upserting into rbook_parties:', error.message);
    throw error;
  }
}

export async function deletePartyFromDb(name: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const { error } = await supabase
    .from(RBOOK_TABLES.PARTIES)
    .delete()
    .eq('name', name.trim());

  if (error) {
    console.error(`Error deleting from rbook_parties name ${name}:`, error.message);
    throw error;
  }
}

export async function upsertSubAccountInDb(
  party: string,
  name: string,
  phone = ''
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanParty = party.trim();
  const cleanName = name.trim();
  if (!cleanParty || !cleanName) return;

  const { error } = await supabase
    .from(RBOOK_TABLES.SUB_ACCOUNTS)
    .upsert(
      {
        party_name: cleanParty,
        name: cleanName,
        phone: phone.trim(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'party_name,name' }
    );

  if (error) {
    console.error('Error upserting into rbook_sub_accounts:', error.message);
    throw error;
  }
}

export async function deleteSubAccountFromDb(party: string, name: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanParty = party.trim();
  const cleanName = name.trim();

  const { error: entriesError } = await supabase
    .from(RBOOK_TABLES.ENTRIES)
    .delete()
    .eq('party', cleanParty)
    .eq('sub_account', cleanName);

  if (entriesError) {
    console.error(`Error deleting entries for sub-account ${cleanParty}/${cleanName}:`, entriesError.message);
    throw entriesError;
  }

  const { error } = await supabase
    .from(RBOOK_TABLES.SUB_ACCOUNTS)
    .delete()
    .eq('party_name', cleanParty)
    .eq('name', cleanName);

  if (error) {
    console.error(`Error deleting sub-account ${cleanParty}/${cleanName}:`, error.message);
    throw error;
  }
}
