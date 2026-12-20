-- Nutrigrade Initial Schema
-- Principles: RLS enabled on every public table, least-privilege policies,
-- indexed foreign keys & access paths, strict check constraints.

-- Enable pgcrypto if needed for gen_random_uuid()
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Helper trigger for updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Products catalog (read-public cache, written by backend Edge Functions)
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  barcode text unique,
  product_name text not null,
  brand text,
  variant text,
  category text not null default 'general_food'
    check (category in (
      'general_food', 'beverages', 'fats_oils_nuts', 'dairy_cheese',
      'red_meat_products', 'cereals_grains', 'snacks_confectionery', 'baby_infant'
    )),
  image_url text,
  image_source text
    check (image_source in ('catalog', 'open_food_facts', 'manufacturer', 'user_uploaded', 'placeholder')),
  ingredients_raw text,
  allergens_declared text[] not null default '{}',
  claims_detected text[] not null default '{}',
  nutrition_basis text check (nutrition_basis in ('per_100g', 'per_100ml', 'per_serving', 'unknown')),
  serving_size_text text,
  nutrition_per_100 jsonb not null default '{}'::jsonb,
  nutrition_per_serving jsonb not null default '{}'::jsonb,
  source text not null default 'open_food_facts',
  source_url text,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_barcode on public.products (barcode) where barcode is not null;
create index if not exists idx_products_name_brand on public.products (lower(product_name), lower(coalesce(brand, '')));

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

alter table public.products enable row level security;

-- Public read access to cached product catalog; writes restricted to service_role
create policy "products_public_select"
  on public.products for select
  to anon, authenticated
  using (true);

grant select on public.products to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Scan records (authenticated user history + optional anonymous insert)
-- ---------------------------------------------------------------------------
create table if not exists public.scan_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null check (char_length(product_name) between 1 and 240),
  brand text check (brand is null or char_length(brand) <= 160),
  barcode text check (barcode is null or char_length(barcode) <= 32),
  category text not null default 'general_food',
  scan_method text not null default 'label_ai'
    check (scan_method in ('label_ai', 'barcode_lookup', 'hybrid')),
  overall_grade text not null
    check (overall_grade in ('A', 'B', 'C', 'D', 'INSUFFICIENT')),
  numeric_score integer check (numeric_score is null or (numeric_score between -20 and 50)),
  nova_group smallint check (nova_group is null or nova_group between 1 and 4),
  confidence_score smallint not null check (confidence_score between 0 and 100),
  product_image_url text,
  image_source text not null default 'placeholder'
    check (image_source in ('catalog', 'open_food_facts', 'manufacturer', 'user_uploaded', 'placeholder')),
  extracted_data jsonb not null default '{}'::jsonb,
  analysis_result jsonb not null default '{}'::jsonb,
  user_corrected boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_scan_records_user_created
  on public.scan_records (user_id, created_at desc)
  where user_id is not null;

create index if not exists idx_scan_records_barcode
  on public.scan_records (barcode)
  where barcode is not null;

create trigger trg_scan_records_updated_at
  before update on public.scan_records
  for each row execute function public.set_updated_at();

alter table public.scan_records enable row level security;

-- Authenticated users can manage only their own scan records
create policy "scan_records_owner_select"
  on public.scan_records for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "scan_records_owner_insert"
  on public.scan_records for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "scan_records_owner_update"
  on public.scan_records for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "scan_records_owner_delete"
  on public.scan_records for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Anonymous scans are stored locally in the browser and never exposed via SELECT;
-- allow anonymous aggregate-only saving? Keep anon SELECT/UPDATE/DELETE completely closed.
grant select, insert, update, delete on public.scan_records to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Contact messages (public INSERT only, no public SELECT)
-- ---------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  topic text not null default 'general'
    check (topic in ('general', 'label_feedback', 'bug_report', 'partnership', 'research')),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  user_id uuid references auth.users(id) on delete set null,
  status text not null default 'new'
    check (status in ('new', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_contact_messages_created on public.contact_messages (created_at desc);

alter table public.contact_messages enable row level security;

-- Anyone can submit a contact message; force initial status = 'new' and valid user_id ownership
create policy "contact_messages_anon_insert"
  on public.contact_messages for insert
  to anon
  with check (status = 'new' and user_id is null);

create policy "contact_messages_auth_insert"
  on public.contact_messages for insert
  to authenticated
  with check (status = 'new' and (user_id is null or user_id = (select auth.uid())));

grant insert on public.contact_messages to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Ingredient decoder glossary (public read reference, service_role writes)
-- ---------------------------------------------------------------------------
create table if not exists public.ingredient_glossary (
  id uuid primary key default gen_random_uuid(),
  canonical_name text not null unique,
  aliases text[] not null default '{}',
  ins_codes text[] not null default '{}',
  category text not null
    check (category in (
      'sweetener', 'fat_oil', 'flour_grain', 'dairy', 'protein',
      'emulsifier', 'preservative', 'stabilizer_thickener', 'acidity_regulator',
      'colour', 'flavour_enhancer', 'raising_agent', 'antioxidant', 'salt_mineral', 'other'
    )),
  summary text not null,
  purpose text not null,
  nutrition_notes text,
  considerations text,
  nova_marker smallint check (nova_marker is null or nova_marker between 1 and 4),
  source_ref text,
  created_at timestamptz not null default now()
);

create index if not exists idx_ingredient_glossary_name on public.ingredient_glossary (lower(canonical_name));
create index if not exists idx_ingredient_glossary_ins on public.ingredient_glossary using gin (ins_codes);

alter table public.ingredient_glossary enable row level security;

create policy "ingredient_glossary_public_select"
  on public.ingredient_glossary for select
  to anon, authenticated
  using (true);

grant select on public.ingredient_glossary to anon, authenticated;
