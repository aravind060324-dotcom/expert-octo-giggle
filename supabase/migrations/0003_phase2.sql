-- VendorTrack Product Phase 2: attachments, prefs, saved views, WhatsApp logs, viewer role

-- ---------------------------------------------------------------------------
-- Roles: read-only viewer
-- ---------------------------------------------------------------------------
alter type public.user_role add value if not exists 'viewer';

-- ---------------------------------------------------------------------------
-- Organization assignment defaults
-- ---------------------------------------------------------------------------
alter table public.organizations
  add column if not exists default_po_owner_id uuid references public.profiles (id) on delete set null,
  add column if not exists default_follow_up_assignee_id uuid references public.profiles (id) on delete set null,
  add column if not exists auto_assign_follow_ups_to_po_owner boolean not null default true;

-- ---------------------------------------------------------------------------
-- purchase_order_attachments
-- ---------------------------------------------------------------------------
create table if not exists public.purchase_order_attachments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders (id) on delete cascade,
  storage_path text not null,
  file_name text not null,
  content_type text,
  size_bytes bigint,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, storage_path)
);

create index if not exists purchase_order_attachments_org_idx
  on public.purchase_order_attachments (organization_id);
create index if not exists purchase_order_attachments_po_idx
  on public.purchase_order_attachments (purchase_order_id);

alter table public.purchase_order_attachments enable row level security;

create policy purchase_order_attachments_select
  on public.purchase_order_attachments for select to authenticated
  using (organization_id = public.current_organization_id());

create policy purchase_order_attachments_insert
  on public.purchase_order_attachments for insert to authenticated
  with check (organization_id = public.current_organization_id());

create policy purchase_order_attachments_delete
  on public.purchase_order_attachments for delete to authenticated
  using (organization_id = public.current_organization_id());

-- ---------------------------------------------------------------------------
-- notification_preferences (1:1 with profile)
-- ---------------------------------------------------------------------------
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default true,
  whatsapp_enabled boolean not null default false,
  whatsapp_phone text,
  quiet_hours_start time,
  quiet_hours_end time,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists notification_preferences_org_idx
  on public.notification_preferences (organization_id);

create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

alter table public.notification_preferences enable row level security;

create policy notification_preferences_select
  on public.notification_preferences for select to authenticated
  using (
    organization_id = public.current_organization_id()
    and (
      user_id = auth.uid()
      or public.is_org_admin()
    )
  );

create policy notification_preferences_upsert
  on public.notification_preferences for insert to authenticated
  with check (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  );

create policy notification_preferences_update
  on public.notification_preferences for update to authenticated
  using (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  )
  with check (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- saved_views (filters for lists / reports)
-- ---------------------------------------------------------------------------
create table if not exists public.saved_views (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  entity_type text not null check (entity_type in ('purchase_orders', 'follow_ups', 'suppliers', 'performance')),
  filters jsonb not null default '{}'::jsonb,
  is_shared boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists saved_views_org_idx on public.saved_views (organization_id);
create index if not exists saved_views_owner_idx on public.saved_views (owner_id);

create trigger saved_views_set_updated_at
before update on public.saved_views
for each row execute function public.set_updated_at();

alter table public.saved_views enable row level security;

create policy saved_views_select
  on public.saved_views for select to authenticated
  using (
    organization_id = public.current_organization_id()
    and (owner_id = auth.uid() or is_shared = true or public.is_org_admin())
  );

create policy saved_views_insert
  on public.saved_views for insert to authenticated
  with check (
    organization_id = public.current_organization_id()
    and owner_id = auth.uid()
  );

create policy saved_views_update
  on public.saved_views for update to authenticated
  using (
    organization_id = public.current_organization_id()
    and owner_id = auth.uid()
  )
  with check (
    organization_id = public.current_organization_id()
    and owner_id = auth.uid()
  );

create policy saved_views_delete
  on public.saved_views for delete to authenticated
  using (
    organization_id = public.current_organization_id()
    and owner_id = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- whatsapp_message_logs
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_message_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete set null,
  direction text not null check (direction in ('outbound', 'inbound')),
  phone text,
  body text,
  template_name text,
  external_id text,
  status text,
  related_entity_type text,
  related_entity_id uuid,
  raw_payload jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists whatsapp_message_logs_org_idx
  on public.whatsapp_message_logs (organization_id);
create index if not exists whatsapp_message_logs_created_idx
  on public.whatsapp_message_logs (created_at desc);

alter table public.whatsapp_message_logs enable row level security;

create policy whatsapp_message_logs_select
  on public.whatsapp_message_logs for select to authenticated
  using (
    organization_id = public.current_organization_id()
    and public.is_org_admin()
  );

-- Inserts come from service-role (cron / webhook); no authenticated insert policy.
