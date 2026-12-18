-- Migration: Decouple accounts from groups, separate regular Income/Expense from Debt/Loan,
-- and clear all existing transactions while keeping accounts & groups.

BEGIN;

-- 1. Drop old foreign keys on rbook_entries and old category/unique constraints on rbook_parties
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'rbook_entries'::regclass
      AND contype = 'f'
  LOOP
    EXECUTE format('ALTER TABLE rbook_entries DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'rbook_parties'::regclass
      AND contype IN ('f', 'u')
  LOOP
    EXECUTE format('ALTER TABLE rbook_parties DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;
END $$;

-- 2. Delete all existing transactions (keep groups & accounts)
DELETE FROM rbook_entries;

-- 3. Keep existing groups and ensure 'General' exists
UPDATE rbook_categories
SET name = TRIM(name)
WHERE name <> TRIM(name);

INSERT INTO rbook_categories (name)
VALUES ('General')
ON CONFLICT (name) DO NOTHING;

-- 4. Keep & deduplicate accounts in rbook_parties (now standalone, not tied to a group)
UPDATE rbook_parties
SET name  = TRIM(name),
    phone = TRIM(COALESCE(phone, ''));

DELETE FROM rbook_parties
WHERE name = '';

CREATE TEMP TABLE _party_canon ON COMMIT DROP AS
SELECT DISTINCT ON (LOWER(name))
  id AS keep_id,
  COALESCE(
    (SELECT p2.phone
     FROM rbook_parties p2
     WHERE LOWER(p2.name) = LOWER(p1.name) AND p2.phone <> ''
     ORDER BY p2.id ASC
     LIMIT 1),
    ''
  ) AS best_phone
FROM rbook_parties p1
ORDER BY LOWER(name), (phone <> '') DESC, id ASC;

UPDATE rbook_parties p
SET phone = c.best_phone
FROM _party_canon c
WHERE p.id = c.keep_id;

DELETE FROM rbook_parties p
WHERE NOT EXISTS (
  SELECT 1 FROM _party_canon c WHERE c.keep_id = p.id
);

DROP INDEX IF EXISTS idx_rbook_parties_category;
ALTER TABLE rbook_parties DROP COLUMN IF EXISTS category_name;
ALTER TABLE rbook_parties ADD CONSTRAINT rbook_parties_name_unique UNIQUE (name);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rbook_parties_name_lower
  ON rbook_parties (LOWER(name));

-- 5. Update rbook_entries foreign keys & add kind ('regular' = Income/Expense, 'debt' = Loan/Debt)
DROP INDEX IF EXISTS idx_rbook_entries_category_party;

ALTER TABLE rbook_entries
  ADD CONSTRAINT rbook_entries_category_fkey
    FOREIGN KEY (category) REFERENCES rbook_categories(name)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  ADD CONSTRAINT rbook_entries_party_fkey
    FOREIGN KEY (party) REFERENCES rbook_parties(name)
    ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE rbook_entries
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'regular'
  CHECK (kind IN ('regular', 'debt'));

CREATE INDEX IF NOT EXISTS idx_rbook_entries_party ON rbook_entries(party);
CREATE INDEX IF NOT EXISTS idx_rbook_entries_kind ON rbook_entries(kind);

COMMIT;
