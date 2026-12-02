-- VendorTrack Step 1 foundation: schema, indexes, RLS, storage policies.
-- Apply with: npx supabase db push

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.user_role as enum (
  'admin',
  'procurement_manager',
  'procurement_executive'
);

create type public.supplier_status as enum ('active', 'inactive');

create type public.po_status as enum (
  'created',
  'awaiting_confirmation',
  'confirmed',
  'in_production',
  'dispatched',
  'partially_delivered',
  'delivered',
  'cancelled'
);

create type public.po_priority as enum ('low', 'medium', 'high', 'critical');

create type public.follow_up_method as enum ('phone', 'email', 'whatsapp', 'meeting');

create type public.follow_up_status as enum ('open', 'completed', 'cancelled');

create type public.follow_up_outcome as enum (
  'reached',
  'no_answer',
  'promised_date',
  'escalated',
  'other'
);

-- ---------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  industry text,
  contact text,
  timezone text not null default 'Asia/Kolkata',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger organizations_set_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users, belongs to one org)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  full_name text not null,
  role public.user_role not null default 'procurement_executive',
  email text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index profiles_organization_id_idx on public.profiles (organization_id);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tenant helpers (SECURITY DEFINER so RLS can call without recursion)
-- ---------------------------------------------------------------------------
create or replace function public.current_organization_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select organization_id
  from public.profiles
  where id = auth.uid()
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.profiles
  where id = auth.uid()
$$;

create or replace function public.is_org_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  )
$$;

revoke all on function public.current_organization_id() from public;
revoke all on function public.current_user_role() from public;
revoke all on function public.is_org_admin() from public;
grant execute on function public.current_organization_id() to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.is_org_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- suppliers
-- ---------------------------------------------------------------------------
create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null,
  contact_name text,
  email text,
  phone text,
  address text,
  category text,
  payment_terms text,
  status public.supplier_status not null default 'active',
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index suppliers_organization_id_idx on public.suppliers (organization_id);
create index suppliers_organization_id_status_idx on public.suppliers (organization_id, status);

create trigger suppliers_set_updated_at
before update on public.suppliers
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- supplier_contacts
-- ---------------------------------------------------------------------------
create table public.supplier_contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index supplier_contacts_organization_id_idx on public.supplier_contacts (organization_id);
create index supplier_contacts_supplier_id_idx on public.supplier_contacts (supplier_id);

create trigger supplier_contacts_set_updated_at
before update on public.supplier_contacts
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- purchase_orders
-- ---------------------------------------------------------------------------
create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  po_number text not null,
  po_date date not null default (timezone('utc', now()))::date,
  original_committed_delivery_date date not null,
  current_committed_delivery_date date not null,
  priority public.po_priority not null default 'medium',
  owner_id uuid references public.profiles (id) on delete set null,
  status public.po_status not null default 'created',
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, po_number)
);

create index purchase_orders_organization_id_idx on public.purchase_orders (organization_id);
create index purchase_orders_organization_id_status_idx on public.purchase_orders (organization_id, status);
create index purchase_orders_organization_id_commitment_idx
  on public.purchase_orders (organization_id, current_committed_delivery_date);
create index purchase_orders_organization_id_supplier_id_idx
  on public.purchase_orders (organization_id, supplier_id);

create trigger purchase_orders_set_updated_at
before update on public.purchase_orders
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- purchase_order_items
-- ---------------------------------------------------------------------------
create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  material text not null,
  part_number text,
  description text,
  quantity_ordered numeric(14, 3) not null check (quantity_ordered >= 0),
  quantity_received numeric(14, 3) not null default 0 check (quantity_received >= 0),
  uom text not null default 'pcs',
  unit_price numeric(14, 2),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (quantity_received <= quantity_ordered)
);

create index purchase_order_items_organization_id_idx on public.purchase_order_items (organization_id);
create index purchase_order_items_po_id_idx on public.purchase_order_items (purchase_order_id);

create trigger purchase_order_items_set_updated_at
before update on public.purchase_order_items
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- commitment_revisions (append-only)
-- ---------------------------------------------------------------------------
create table public.commitment_revisions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  previous_date date not null,
  new_date date not null,
  reason text not null,
  changed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index commitment_revisions_organization_id_idx on public.commitment_revisions (organization_id);
create index commitment_revisions_po_id_idx on public.commitment_revisions (purchase_order_id);

-- ---------------------------------------------------------------------------
-- delivery_updates
-- ---------------------------------------------------------------------------
create table public.delivery_updates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  dispatch_date date,
  receipt_date date,
  remarks text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create index delivery_updates_organization_id_idx on public.delivery_updates (organization_id);
create index delivery_updates_po_id_idx on public.delivery_updates (purchase_order_id);

-- ---------------------------------------------------------------------------
-- follow_up_tasks
-- ---------------------------------------------------------------------------
create table public.follow_up_tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  supplier_id uuid not null references public.suppliers (id) on delete restrict,
  purchase_order_id uuid references public.purchase_orders (id) on delete set null,
  follow_up_at timestamptz not null,
  assigned_to uuid references public.profiles (id) on delete set null,
  method public.follow_up_method not null default 'phone',
  purpose text not null,
  outcome public.follow_up_outcome,
  next_follow_up_at timestamptz,
  status public.follow_up_status not null default 'open',
  remarks text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index follow_up_tasks_organization_id_idx on public.follow_up_tasks (organization_id);
create index follow_up_tasks_assignee_due_idx
  on public.follow_up_tasks (organization_id, assigned_to, follow_up_at);
create index follow_up_tasks_supplier_id_idx
  on public.follow_up_tasks (organization_id, supplier_id);

create trigger follow_up_tasks_set_updated_at
before update on public.follow_up_tasks
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  entity_type text,
  entity_id uuid,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, dedupe_key)
);

create index notifications_organization_id_created_at_idx
  on public.notifications (organization_id, created_at desc);
create index notifications_user_id_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- audit_logs
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index audit_logs_organization_id_created_at_idx
  on public.audit_logs (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.suppliers enable row level security;
alter table public.supplier_contacts enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.commitment_revisions enable row level security;
alter table public.delivery_updates enable row level security;
alter table public.follow_up_tasks enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- organizations
create policy organizations_select_own
  on public.organizations for select to authenticated
  using (id = public.current_organization_id());

create policy organizations_update_admin
  on public.organizations for update to authenticated
  using (id = public.current_organization_id() and public.is_org_admin())
  with check (id = public.current_organization_id() and public.is_org_admin());

-- Inserts go through register/onboarding server actions using the service role
-- (or a SECURITY DEFINER RPC). No direct authenticated insert on organizations.

-- profiles
create policy profiles_select_same_org
  on public.profiles for select to authenticated
  using (organization_id = public.current_organization_id());

create policy profiles_update_self_or_admin
  on public.profiles for update to authenticated
  using (
    organization_id = public.current_organization_id()
    and (id = auth.uid() or public.is_org_admin())
  )
  with check (
    organization_id = public.current_organization_id()
    and (id = auth.uid() or public.is_org_admin())
  );

-- Generic tenant CRUD policies
create policy suppliers_tenant_all
  on public.suppliers for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy supplier_contacts_tenant_all
  on public.supplier_contacts for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy purchase_orders_tenant_all
  on public.purchase_orders for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy purchase_order_items_tenant_all
  on public.purchase_order_items for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy commitment_revisions_tenant_all
  on public.commitment_revisions for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy delivery_updates_tenant_all
  on public.delivery_updates for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy follow_up_tasks_tenant_all
  on public.follow_up_tasks for all to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

create policy notifications_select_own
  on public.notifications for select to authenticated
  using (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  );

create policy notifications_update_own
  on public.notifications for update to authenticated
  using (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  )
  with check (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  );

create policy audit_logs_select_same_org
  on public.audit_logs for select to authenticated
  using (organization_id = public.current_organization_id());

create policy audit_logs_insert_same_org
  on public.audit_logs for insert to authenticated
  with check (organization_id = public.current_organization_id());

-- ---------------------------------------------------------------------------
-- Storage bucket for org-scoped files (upload UI later)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('organization-files', 'organization-files', false)
on conflict (id) do nothing;

create policy organization_files_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'organization-files'
    and (storage.foldername(name))[1] = public.current_organization_id()::text
  );

create policy organization_files_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'organization-files'
    and (storage.foldername(name))[1] = public.current_organization_id()::text
  );

create policy organization_files_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'organization-files'
    and (storage.foldername(name))[1] = public.current_organization_id()::text
  )
  with check (
    bucket_id = 'organization-files'
    and (storage.foldername(name))[1] = public.current_organization_id()::text
  );

create policy organization_files_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'organization-files'
    and (storage.foldername(name))[1] = public.current_organization_id()::text
  );
