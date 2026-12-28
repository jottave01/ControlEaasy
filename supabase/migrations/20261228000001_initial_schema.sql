-- ============================================================================
-- ControlEasy — Schema Inicial Completo + Row Level Security (PostgreSQL 17)
-- Isolamento por usuário e família (Modo Casal), Trial Grátis de 3 dias,
-- Lançamentos, Orçamentos, Cartões, Faturas, PDF Import, Dívidas e Mercado Pago
-- ============================================================================

create extension if not exists "pgcrypto";

-- Schema privado (não exposto na Data API do PostgREST) para helpers de RLS
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Função utilitária de updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. ESPAÇOS FINANCEIROS (INDIVIDUAL & MODO CASAL/FAMÍLIA) E PERFIS
-- ============================================================================

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Meu Controle',
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists households_owner_id_idx on public.households (owner_id);

create trigger households_set_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Usuário',
  email text,
  avatar_url text,
  active_household_id uuid references public.households(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_active_household_id_idx on public.profiles (active_household_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create table if not exists public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'partner')),
  joined_at timestamptz not null default now(),
  unique (household_id, user_id)
);

create index if not exists household_members_user_id_idx on public.household_members (user_id);
create index if not exists household_members_household_user_idx on public.household_members (household_id, user_id);

create table if not exists public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  invite_code text not null unique,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  accepted_by uuid references public.profiles(id) on delete set null,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

create index if not exists household_invites_household_id_idx on public.household_invites (household_id);
create index if not exists household_invites_invited_by_idx on public.household_invites (invited_by);
create index if not exists household_invites_accepted_by_idx on public.household_invites (accepted_by);

-- Helper seguro em schema privado para validação performática de RLS
create or replace function private.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_household_member(uuid) from public, anon;
grant execute on function private.is_household_member(uuid) to authenticated;

-- Helper seguro para verificar se dois perfis compartilham o mesmo household (Modo Casal)
create or replace function private.shares_household_with(p_other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members hm1
    join public.household_members hm2 on hm1.household_id = hm2.household_id
    where hm1.user_id = (select auth.uid())
      and hm2.user_id = p_other_user_id
  );
$$;

revoke all on function private.shares_household_with(uuid) from public, anon;
grant execute on function private.shares_household_with(uuid) to authenticated;

-- ============================================================================
-- 2. PLANOS, TRIAL DE 3 DIAS E MERCADO PAGO
-- ============================================================================

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null unique references public.households(id) on delete cascade,
  plan_code text not null default 'free' check (plan_code in ('free', 'premium')),
  status text not null default 'trialing' check (status in ('trialing', 'active', 'past_due', 'cancelled', 'expired')),
  trial_starts_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '3 days'),
  current_period_end timestamptz,
  payment_method text check (payment_method in ('pix', 'credit_card')),
  mp_preapproval_id text,
  mp_last_payment_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

create table if not exists public.payment_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  mp_payment_id text,
  event_type text not null,
  amount numeric(14, 2),
  status text not null,
  raw_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_events_household_id_idx on public.payment_events (household_id);

-- ============================================================================
-- 3. LANÇAMENTOS (ENTRADAS E SAÍDAS) E ORÇAMENTO MENSAL
-- ============================================================================

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  type text not null check (type in ('income', 'expense')),
  amount numeric(14, 2) not null check (amount > 0),
  category text not null,
  description text not null,
  payment_method text not null default 'pix' check (payment_method in ('pix', 'credit_card', 'cash', 'boleto', 'transfer')),
  transaction_date date not null default current_date,
  source text not null default 'manual' check (source in ('manual', 'smart_input', 'invoice_payment', 'debt_payment')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists transactions_household_date_idx on public.transactions (household_id, transaction_date desc);
create index if not exists transactions_household_type_cat_idx on public.transactions (household_id, type, category);
create index if not exists transactions_created_by_idx on public.transactions (created_by);

create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

create table if not exists public.category_budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  category text not null,
  monthly_limit numeric(14, 2) not null check (monthly_limit > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (household_id, category)
);

create index if not exists category_budgets_household_id_idx on public.category_budgets (household_id);
create index if not exists category_budgets_created_by_idx on public.category_budgets (created_by);

create trigger category_budgets_set_updated_at
  before update on public.category_budgets
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. CARTÕES DE CRÉDITO, FATURAS, PARCELAS E IMPORTAÇÃO DE PDF
-- ============================================================================

create table if not exists public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  color text not null default '#059669',
  total_limit numeric(14, 2) not null check (total_limit >= 0),
  closing_day smallint not null check (closing_day between 1 and 31),
  due_day smallint not null check (due_day between 1 and 31),
  recovered_limit numeric(14, 2) not null default 0 check (recovered_limit >= 0),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists credit_cards_household_id_idx on public.credit_cards (household_id);
create index if not exists credit_cards_created_by_idx on public.credit_cards (created_by);

create trigger credit_cards_set_updated_at
  before update on public.credit_cards
  for each row execute function public.set_updated_at();

create table if not exists public.card_invoices (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  card_id uuid not null references public.credit_cards(id) on delete cascade,
  reference_month date not null,
  closing_date date not null,
  due_date date not null,
  status text not null default 'open' check (status in ('open', 'closed', 'paid')),
  paid_amount numeric(14, 2),
  paid_at timestamptz,
  payment_transaction_id uuid references public.transactions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_id, reference_month)
);

create index if not exists card_invoices_household_month_idx on public.card_invoices (household_id, reference_month);
create index if not exists card_invoices_card_id_idx on public.card_invoices (card_id);
create index if not exists card_invoices_payment_tx_idx on public.card_invoices (payment_transaction_id);

create trigger card_invoices_set_updated_at
  before update on public.card_invoices
  for each row execute function public.set_updated_at();

create table if not exists public.invoice_imports (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  card_id uuid not null references public.credit_cards(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  storage_path text not null,
  reference_month date not null,
  invoice_total numeric(14, 2),
  extracted_items jsonb not null default '[]'::jsonb,
  status text not null default 'pending_review' check (status in ('pending_review', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoice_imports_household_id_idx on public.invoice_imports (household_id);
create index if not exists invoice_imports_card_id_idx on public.invoice_imports (card_id);
create index if not exists invoice_imports_uploaded_by_idx on public.invoice_imports (uploaded_by);

create trigger invoice_imports_set_updated_at
  before update on public.invoice_imports
  for each row execute function public.set_updated_at();

create table if not exists public.card_purchases (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  card_id uuid not null references public.credit_cards(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  import_id uuid references public.invoice_imports(id) on delete set null,
  description text not null,
  category text not null,
  purchase_date date not null,
  total_amount numeric(14, 2) not null check (total_amount > 0),
  installments_count smallint not null default 1 check (installments_count >= 1),
  status text not null default 'active' check (status in ('active', 'completed')),
  dedup_fingerprint text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists card_purchases_household_id_idx on public.card_purchases (household_id);
create index if not exists card_purchases_card_id_idx on public.card_purchases (card_id);
create index if not exists card_purchases_created_by_idx on public.card_purchases (created_by);
create index if not exists card_purchases_import_id_idx on public.card_purchases (import_id);
create unique index if not exists card_purchases_dedup_idx
  on public.card_purchases (card_id, dedup_fingerprint)
  where dedup_fingerprint is not null;

create trigger card_purchases_set_updated_at
  before update on public.card_purchases
  for each row execute function public.set_updated_at();

create table if not exists public.card_installments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  card_id uuid not null references public.credit_cards(id) on delete cascade,
  purchase_id uuid not null references public.card_purchases(id) on delete cascade,
  invoice_id uuid not null references public.card_invoices(id) on delete cascade,
  installment_number smallint not null check (installment_number >= 1),
  installments_count smallint not null check (installments_count >= 1),
  amount numeric(14, 2) not null check (amount > 0),
  due_date date not null,
  is_paid boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  unique (purchase_id, installment_number)
);

create index if not exists card_installments_household_due_idx on public.card_installments (household_id, due_date);
create index if not exists card_installments_card_paid_idx on public.card_installments (card_id, is_paid);
create index if not exists card_installments_invoice_id_idx on public.card_installments (invoice_id);
create index if not exists card_installments_purchase_id_idx on public.card_installments (purchase_id);

-- ============================================================================
-- 5. EMPRÉSTIMOS E FINANCIAMENTOS (ABA DÍVIDAS)
-- ============================================================================

create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  total_amount numeric(14, 2) not null check (total_amount > 0),
  installment_amount numeric(14, 2) not null check (installment_amount > 0),
  total_installments smallint not null check (total_installments >= 1),
  paid_installments smallint not null default 0 check (paid_installments >= 0 and paid_installments <= total_installments),
  due_day smallint not null check (due_day between 1 and 31),
  next_due_date date,
  status text not null default 'active' check (status in ('active', 'paid_off')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists debts_household_id_idx on public.debts (household_id);
create index if not exists debts_created_by_idx on public.debts (created_by);

create trigger debts_set_updated_at
  before update on public.debts
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 6. ONBOARDING AUTOMÁTICO NO CADASTRO (PERFIL + HOUSEHOLD + 3 DIAS GRÁTIS)
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household_id uuid;
  v_full_name text;
begin
  v_full_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'Usuário'), '@', 1)
  );

  insert into public.households (name, owner_id)
  values ('Finanças de ' || v_full_name, new.id)
  returning id into v_household_id;

  insert into public.profiles (id, full_name, email, avatar_url, active_household_id)
  values (
    new.id,
    v_full_name,
    new.email,
    new.raw_user_meta_data ->> 'avatar_url',
    v_household_id
  );

  insert into public.household_members (household_id, user_id, role)
  values (v_household_id, new.id, 'owner');

  insert into public.subscriptions (
    household_id,
    plan_code,
    status,
    trial_starts_at,
    trial_ends_at
  )
  values (
    v_household_id,
    'free',
    'trialing',
    now(),
    now() + interval '3 days'
  );

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) ESTRITO EM TODAS AS TABELAS
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_invites enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_events enable row level security;
alter table public.transactions enable row level security;
alter table public.category_budgets enable row level security;
alter table public.credit_cards enable row level security;
alter table public.card_invoices enable row level security;
alter table public.invoice_imports enable row level security;
alter table public.card_purchases enable row level security;
alter table public.card_installments enable row level security;
alter table public.debts enable row level security;

-- PROFILES
create policy "profiles_select_own_or_partner"
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select private.shares_household_with(id))
  );

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- HOUSEHOLDS
create policy "households_select_member"
  on public.households for select
  to authenticated
  using ((select private.is_household_member(id)));

create policy "households_update_owner"
  on public.households for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- HOUSEHOLD MEMBERS
create policy "household_members_select_member"
  on public.household_members for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "household_members_delete_self_or_owner"
  on public.household_members for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.households h
      where h.id = household_id and h.owner_id = (select auth.uid())
    )
  );

-- HOUSEHOLD INVITES
create policy "household_invites_select_member"
  on public.household_invites for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "household_invites_insert_member"
  on public.household_invites for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and invited_by = (select auth.uid())
  );

create policy "household_invites_update_member"
  on public.household_invites for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

-- SUBSCRIPTIONS & PAYMENT EVENTS (somente leitura pelo cliente; escrita via trigger/webhook seguro)
create policy "subscriptions_select_member"
  on public.subscriptions for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "payment_events_select_member"
  on public.payment_events for select
  to authenticated
  using ((select private.is_household_member(household_id)));

-- TRANSACTIONS
create policy "transactions_select_member"
  on public.transactions for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "transactions_insert_member"
  on public.transactions for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and created_by = (select auth.uid())
  );

create policy "transactions_update_member"
  on public.transactions for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "transactions_delete_member"
  on public.transactions for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- CATEGORY BUDGETS
create policy "category_budgets_select_member"
  on public.category_budgets for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "category_budgets_insert_member"
  on public.category_budgets for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and created_by = (select auth.uid())
  );

create policy "category_budgets_update_member"
  on public.category_budgets for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "category_budgets_delete_member"
  on public.category_budgets for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- CREDIT CARDS
create policy "credit_cards_select_member"
  on public.credit_cards for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "credit_cards_insert_member"
  on public.credit_cards for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and created_by = (select auth.uid())
  );

create policy "credit_cards_update_member"
  on public.credit_cards for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "credit_cards_delete_member"
  on public.credit_cards for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- CARD INVOICES
create policy "card_invoices_select_member"
  on public.card_invoices for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "card_invoices_insert_member"
  on public.card_invoices for insert
  to authenticated
  with check ((select private.is_household_member(household_id)));

create policy "card_invoices_update_member"
  on public.card_invoices for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "card_invoices_delete_member"
  on public.card_invoices for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- INVOICE IMPORTS
create policy "invoice_imports_select_member"
  on public.invoice_imports for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "invoice_imports_insert_member"
  on public.invoice_imports for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and uploaded_by = (select auth.uid())
  );

create policy "invoice_imports_update_member"
  on public.invoice_imports for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

-- CARD PURCHASES
create policy "card_purchases_select_member"
  on public.card_purchases for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "card_purchases_insert_member"
  on public.card_purchases for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and created_by = (select auth.uid())
  );

create policy "card_purchases_update_member"
  on public.card_purchases for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "card_purchases_delete_member"
  on public.card_purchases for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- CARD INSTALLMENTS
create policy "card_installments_select_member"
  on public.card_installments for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "card_installments_insert_member"
  on public.card_installments for insert
  to authenticated
  with check ((select private.is_household_member(household_id)));

create policy "card_installments_update_member"
  on public.card_installments for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "card_installments_delete_member"
  on public.card_installments for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- DEBTS
create policy "debts_select_member"
  on public.debts for select
  to authenticated
  using ((select private.is_household_member(household_id)));

create policy "debts_insert_member"
  on public.debts for insert
  to authenticated
  with check (
    (select private.is_household_member(household_id))
    and created_by = (select auth.uid())
  );

create policy "debts_update_member"
  on public.debts for update
  to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy "debts_delete_member"
  on public.debts for delete
  to authenticated
  using ((select private.is_household_member(household_id)));

-- ============================================================================
-- 8. STORAGE BUCKET PRIVADO PARA PDFs DE FATURA (COM RLS POR HOUSEHOLD)
-- Padrão de caminho do arquivo: <household_id>/<card_id>/<arquivo>.pdf
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('invoices', 'invoices', false, 15728640, array['application/pdf'])
on conflict (id) do update
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array['application/pdf'];

create policy "invoices_storage_select_member"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'invoices'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and (select private.is_household_member(((storage.foldername(name))[1])::uuid))
  );

create policy "invoices_storage_insert_member"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'invoices'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and (select private.is_household_member(((storage.foldername(name))[1])::uuid))
  );

create policy "invoices_storage_update_member"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'invoices'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and (select private.is_household_member(((storage.foldername(name))[1])::uuid))
  )
  with check (
    bucket_id = 'invoices'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and (select private.is_household_member(((storage.foldername(name))[1])::uuid))
  );

create policy "invoices_storage_delete_member"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'invoices'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and (select private.is_household_member(((storage.foldername(name))[1])::uuid))
  );
