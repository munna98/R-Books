-- Incremental migration for transaction receipt attachments
-- Branch: feature/transaction-receipt-attachments

-- 1. Add receipt_path column to rbook_entries (idempotent)
ALTER TABLE rbook_entries
  ADD COLUMN IF NOT EXISTS receipt_path TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_rbook_entries_receipt_path
  ON rbook_entries(receipt_path)
  WHERE receipt_path IS NOT NULL;

-- 2. Create/update public storage bucket for receipt images (max 5 MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'rbook-receipts',
  'rbook-receipts',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Storage RLS policies for rbook-receipts bucket (idempotent)
DROP POLICY IF EXISTS "Allow public all access on rbook-receipts" ON storage.objects;
CREATE POLICY "Allow public all access on rbook-receipts" ON storage.objects
  FOR ALL TO public
  USING (bucket_id = 'rbook-receipts')
  WITH CHECK (bucket_id = 'rbook-receipts');
