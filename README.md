# R-Books (Khata App)

A modern, mobile-first business ledger & cashflow management application built with Next.js and Supabase.

---

## 🗄️ Supabase Backend Setup

The database uses the `rbook_tablename` prefix convention with a **Categories → Parties → Entries** hierarchy (all entries belong strictly to a Party under a Category):
- **`rbook_categories`**: Stores top-level ledger categories (e.g., Customers, Suppliers, Expenses).
- **`rbook_parties`**: Stores parties belonging to a category, along with optional phone details.
- **`rbook_entries`**: Stores all Cash IN (+) and Cash OUT (-) ledger entries linked to a Party under a Category.
- **`rbook_settings`**: (Optional) Stores business preferences.

### 1. Run SQL Migration in Supabase

Go to your Supabase project dashboard -> **SQL Editor** -> **New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.

---

## 🚀 Environment Variables (Vercel & Local)

Add these two environment variables inside **Vercel** (`Settings -> Environment Variables`) or in your local `.env.local`:

```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-anon-public-key
```

### Local Development

1. Run the local dev server:
   ```bash
   npm run dev
   ```
2. Open [http://localhost:3000](http://localhost:3000).

If environment variables are omitted, the app will seamlessly run in local offline mode backed by localStorage. Once connected to Supabase, it automatically syncs with the live cloud backend and enables real-time updates!
