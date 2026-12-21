-- Juste Prix schema. Run in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table creator_submissions (
  id uuid primary key default gen_random_uuid(),
  instagram_handle text not null check (length(instagram_handle) between 1 and 60),
  follower_count integer not null check (follower_count > 0),
  primary_niche text not null,
  secondary_niche text,
  content_language text not null,
  audience_geography text,
  broadcast_members integer check (broadcast_members is null or broadcast_members >= 0),
  deletion_requested_at timestamptz,
  submitted_at timestamptz not null default now()
);
create index on creator_submissions (lower(instagram_handle));
create index on creator_submissions (primary_niche);

create table reel_performance (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references creator_submissions(id) on delete cascade,
  reel_type text not null check (reel_type in ('recent_organic_1','recent_organic_2','recent_organic_3','best_30_days','best_30_days_same_as_recent')),
  views integer not null check (views >= 0),
  accounts_reached integer check (accounts_reached is null or accounts_reached >= 0),
  likes integer not null check (likes >= 0),
  comments integer not null check (comments >= 0),
  shares integer not null check (shares >= 0),
  saves integer not null check (saves >= 0),
  unique (submission_id, reel_type)
);

create table commercial_history (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references creator_submissions(id) on delete cascade,
  brand_name text not null,
  brand_category text not null,
  actual_fee numeric(12,2) not null check (actual_fee >= 0),
  paid_reel_views integer check (paid_reel_views is null or paid_reel_views > 0),
  deliverables text not null check (deliverables in ('reel_only','bundle_fee_separated','bundle','barter')),
  usage_rights text not null,
  exclusivity text,
  completion_status text not null check (completion_status in ('completed','ongoing','cancelled')),
  evidence_status text not null default 'self_reported' check (evidence_status in ('self_reported','screenshot_provided','verified_by_admin')),
  admin_eligible boolean not null default true,
  admin_note text,
  unique (submission_id, brand_name, actual_fee)
);

create table campaign_requests (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references creator_submissions(id) on delete cascade,
  brand_name text not null,
  brand_category text not null,
  campaign_description text not null,
  deliverables jsonb not null,
  usage_rights text not null,
  exclusivity text,
  production_requirements text not null,
  campaign_duration text not null,
  creator_minimum_fee numeric(12,2) check (creator_minimum_fee is null or creator_minimum_fee >= 0)
);

create table formula_versions (
  version text primary key,
  config jsonb not null,
  notes text,
  created_at timestamptz not null default now()
);

create table pricing_calculations (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null unique references creator_submissions(id) on delete cascade,
  expected_sponsored_views integer,
  personal_cpm numeric(12,2),
  market_cpm numeric(12,2),
  applicable_cpm numeric(12,2),
  base_reel_fee numeric(12,2),
  affinity_score numeric(5,1) not null check (affinity_score between 0 and 100),
  affinity_classification text not null,
  campaign_additions numeric(12,2) not null default 0 check (campaign_additions >= 0),
  minimum_price numeric(12,2),
  recommended_price numeric(12,2),
  premium_quote numeric(12,2),
  pricing_pathway text not null check (pricing_pathway in ('A','B','C')),
  confidence_level text not null,
  formula_version text not null references formula_versions(version),
  calculation_explanation jsonb not null,
  input_snapshot jsonb not null,
  calculated_at timestamptz not null default now()
);

create table benchmark_deals (
  id uuid primary key default gen_random_uuid(),
  creator_niche text not null,
  follower_bracket text not null,
  organic_performance_bracket text not null,
  deliverable_type text not null,
  usage_rights text not null,
  exclusivity text not null,
  actual_fee numeric(12,2) not null check (actual_fee > 0),
  paid_reel_views integer not null check (paid_reel_views > 0),
  organic_median_views integer check (organic_median_views is null or organic_median_views > 0),
  calculated_cpm numeric(12,2) generated always as (round(actual_fee / paid_reel_views * 1000, 2)) stored,
  evidence_status text not null default 'self_reported',
  eligibility_status text not null default 'eligible' check (eligibility_status in ('eligible','excluded')),
  exclusion_reason text,
  source_type text not null check (source_type in ('creator','agency','admin_import','creator_submission')),
  created_at timestamptz not null default now()
);
create index on benchmark_deals (creator_niche, follower_bracket, deliverable_type) where eligibility_status = 'eligible';

create table market_benchmarks (
  id uuid primary key default gen_random_uuid(),
  niche text not null, follower_bracket text not null, performance_bracket text not null,
  deliverable_type text not null,
  benchmark_cpm numeric(12,2) not null check (benchmark_cpm > 0),
  sample_size integer not null check (sample_size > 0),
  methodology_version text not null,
  updated_at timestamptz not null default now()
);

create table admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role = 'admin')
);

insert into formula_versions (version, config, notes) values
 ('1.0.0', '{"minPersonalDeals":3,"minMarketSample":5,"minFactorSample":5,"minPremiumSample":8,"premiumPercentile":0.75,"additionRules":[]}', 'Initial methodology. No default addition rules.');

-- Security: RLS on, creators get NO policies. Creator writes happen only through the
-- server API using the service-role key. Authenticated admins can read/manage everything.
create or replace function is_admin() returns boolean language sql security definer stable as
$$ select exists (select 1 from admin_users where auth_user_id = auth.uid()) $$;

do $$ declare t text; begin
  foreach t in array array['creator_submissions','reel_performance','commercial_history','campaign_requests',
    'formula_versions','pricing_calculations','benchmark_deals','market_benchmarks','admin_users'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "admin all" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
end $$;

-- After creating your admin login in Supabase Auth:
-- insert into admin_users (auth_user_id) values ('<your auth user uuid>');
