# Juste Prix

Instagram creator commercial pricing for India. Next.js + TypeScript + Tailwind + Supabase.

## Setup
1. `npm install`
2. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
3. Copy `.env.example` to `.env.local` and fill in the three keys. The service-role key is server-only.
4. In Supabase Auth, create your admin user, then run `insert into admin_users (auth_user_id) values ('<uuid>');`
5. `npm run dev`; creators use `/`, you use `/admin`.
6. `npm test` runs the pricing engine tests.

Without Supabase keys the calculator still runs but tells the creator the result was **not saved**.
The benchmark table starts empty on purpose, so every estimate returns "not enough data" until you add real completed deals.

## Security
RLS is enabled on every table with admin-only policies. Creators have no direct database access; all creator writes go through `/api/calculate` with the service-role key. Every admin page and the CSV export call `requireAdmin()` server-side.

## Deploy on Vercel
1. Push this folder to a GitHub repo (files at the repo root).
2. Vercel > Add New > Project > import the repo. Framework is auto-detected as Next.js.
3. Add environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
4. Deploy. Without the variables the calculator still works, but nothing is saved and `/admin` is disabled.
