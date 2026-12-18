import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { CategoryRecord, Entry, EntryKind, EntryType, PartyRecord } from './types';
import { validateReceiptImage } from './receipts';

export const RBOOK_TABLES = {
  CATEGORIES: 'rbook_categories',
  PARTIES: 'rbook_parties',
  ENTRIES: 'rbook_entries',
} as const;

export interface DbCategoryRow {
  id: number;
  name: string;
  created_at?: string;
}

export interface DbPartyRow {
  id: number;
  name: string;
  phone: string | null;
  created_at?: string;
}

export interface DbEntryRow {
  id: number;
  type: EntryType;
  kind?: EntryKind | null;
  amount: number;
  category: string;
  party: string;
  account: string;
  date: string;
  note: string | null;
  receipt_path?: string | null;
  created_at?: string;
}

const supabaseUrl = (
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  ''
).trim();
const supabaseAnonKey = (
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith('http') &&
  !supabaseUrl.includes('your-project-id')
);

export function getSupabaseConfigDiagnostic(): string | null {
  if (!supabaseUrl && !supabaseAnonKey) {
    return 'SUPABASE_URL and SUPABASE_ANON_KEY were empty at build time.';
  }
  if (!supabaseUrl) return 'SUPABASE_URL is missing.';
  if (!supabaseUrl.startsWith('http') || supabaseUrl.includes('your-project-id')) {
    return 'SUPABASE_URL is not a valid Supabase project URL.';
  }
  if (!supabaseAnonKey) return 'SUPABASE_ANON_KEY is missing.';
  return null;
}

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

export async function fetchCategoriesFromDb(): Promise<CategoryRecord[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from(RBOOK_TABLES.CATEGORIES)
    .select('name')
    .order('name', { ascending: true });

  if (error) {
    console.error('Error fetching rbook_categories from Supabase:', error.message);
    throw error;
  }

  return (data || []).map((row: { name: string }) => ({
    name: row.name,
  }));
}

export async function fetchPartiesFromDb(): Promise<PartyRecord[]> {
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
    kind: row.kind === 'debt' ? 'debt' : 'regular',
    amount: Number(row.amount),
    category: (row.category || 'General').trim(),
    party: row.party,
    account: row.account || 'Cash',
    date: row.date,
    note: row.note || '',
    receiptPath: row.receipt_path || undefined,
  }));
}

export async function upsertCategoryInDb(name: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const trimmed = name.trim();
  if (!trimmed) return;

  const { error } = await supabase
    .from(RBOOK_TABLES.CATEGORIES)
    .upsert(
      {
        name: trimmed,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'name' }
    );

  if (error) {
    console.error('Error upserting into rbook_categories:', error.message);
    throw error;
  }
}

export async function deleteCategoryFromDb(name: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const clean = name.trim();
  if (!clean || clean.toLowerCase() === 'general') return;

  // Move any transactions tagged with this group to 'General' before deleting the group
  await upsertCategoryInDb('General');
  const { error: moveError } = await supabase
    .from(RBOOK_TABLES.ENTRIES)
    .update({
      category: 'General',
      updated_at: new Date().toISOString(),
    })
    .eq('category', clean);

  if (moveError) {
    console.error(`Error reassigning rbook_entries from group ${clean}:`, moveError.message);
    throw moveError;
  }

  const { error } = await supabase
    .from(RBOOK_TABLES.CATEGORIES)
    .delete()
    .eq('name', clean);

  if (error) {
    console.error(`Error deleting from rbook_categories name ${clean}:`, error.message);
    throw error;
  }
}

export async function upsertPartyInDb(name: string, phone = ''): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanName = name.trim();
  if (!cleanName) return;

  const { error } = await supabase
    .from(RBOOK_TABLES.PARTIES)
    .upsert(
      {
        name: cleanName,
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

export async function updatePartyInDb(
  oldName: string,
  next: { name: string; phone?: string }
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanOldName = oldName.trim();
  const cleanNextName = next.name.trim();
  const cleanPhone = (next.phone || '').trim();
  if (!cleanOldName || !cleanNextName) return;

  const { data, error } = await supabase
    .from(RBOOK_TABLES.PARTIES)
    .update({
      name: cleanNextName,
      phone: cleanPhone,
      updated_at: new Date().toISOString(),
    })
    .eq('name', cleanOldName)
    .select('id');

  if (error) {
    console.error(`Error updating rbook_parties ${cleanOldName}:`, error.message);
    throw error;
  }

  if (!data || data.length === 0) {
    await upsertPartyInDb(cleanNextName, cleanPhone);
  }
}

export async function deletePartyFromDb(name: string): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanName = name.trim();
  const { error } = await supabase
    .from(RBOOK_TABLES.PARTIES)
    .delete()
    .eq('name', cleanName);

  if (error) {
    console.error(`Error deleting from rbook_parties ${cleanName}:`, error.message);
    throw error;
  }
}

export async function insertEntryIntoDb(
  entry: Omit<Entry, 'id' | 'runningBalance'>
): Promise<Entry> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const cleanCategory = entry.category.trim() || 'General';
  const cleanParty = entry.party.trim();
  if (!cleanParty) throw new Error('Account is required for an entry');

  const payload = {
    type: entry.type,
    kind: entry.kind === 'debt' ? 'debt' : 'regular',
    amount: entry.amount,
    category: cleanCategory,
    party: cleanParty,
    account: entry.account || 'Cash',
    date: entry.date,
    note: entry.note || '',
    receipt_path: entry.receiptPath || null,
  };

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
    kind: row.kind === 'debt' ? 'debt' : 'regular',
    amount: Number(row.amount),
    category: row.category,
    party: row.party,
    account: row.account,
    date: row.date,
    note: row.note || '',
    receiptPath: row.receipt_path || undefined,
  };
}

export async function updateEntryInDb(
  id: number,
  fields: Partial<Omit<Entry, 'id' | 'runningBalance'>>
): Promise<void> {
  if (!supabase) throw new Error('Supabase client is not configured');

  const updatePayload: Record<string, unknown> = {};
  if (fields.type !== undefined) updatePayload.type = fields.type;
  if (fields.kind !== undefined) updatePayload.kind = fields.kind === 'debt' ? 'debt' : 'regular';
  if (fields.amount !== undefined) updatePayload.amount = fields.amount;
  if (fields.category !== undefined) updatePayload.category = fields.category.trim() || 'General';
  if (fields.party !== undefined) updatePayload.party = fields.party.trim();
  if (fields.account !== undefined) updatePayload.account = fields.account;
  if (fields.date !== undefined) updatePayload.date = fields.date;
  if (fields.note !== undefined) updatePayload.note = fields.note;
  if (fields.receiptPath !== undefined) updatePayload.receipt_path = fields.receiptPath || null;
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

const RECEIPT_BUCKET = 'rbook-receipts';

export function getReceiptPublicUrl(path: string): string {
  if (!supabase) return '';
  return supabase.storage.from(RECEIPT_BUCKET).getPublicUrl(path).data.publicUrl;
}

export async function uploadReceiptImage(entryId: number, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase client is not configured');
  const validationError = validateReceiptImage(file);
  if (validationError) throw new Error(validationError);
  const extensionByType: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
  };
  const extension = extensionByType[file.type.toLowerCase()];
  const unique = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path = `${entryId}/${unique}.${extension}`;
  const { error } = await supabase.storage.from(RECEIPT_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export async function deleteReceiptImage(path?: string): Promise<void> {
  if (!supabase || !path) return;
  const { error } = await supabase.storage.from(RECEIPT_BUCKET).remove([path]);
  if (error) throw error;
}
