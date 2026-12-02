-- VendorTrack Product Phase 3: AI insights, recommendations, assistant history

-- ---------------------------------------------------------------------------
-- ai_recommendations — suggested actions awaiting human accept/edit/dismiss
-- ---------------------------------------------------------------------------
create table if not exists public.ai_recommendations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (
    kind in (
      'follow_up_schedule',
      'follow_up_draft',
      'risk_alert',
      'production_impact'
    )
  ),
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'edited', 'dismissed')
  ),
  entity_type text,
  entity_id uuid,
  title text not null,
  rationale text,
  payload jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles (id) on delete set null,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists ai_recommendations_org_status_idx
  on public.ai_recommendations (organization_id, status);
create index if not exists ai_recommendations_entity_idx
  on public.ai_recommendations (organization_id, entity_type, entity_id);

create trigger ai_recommendations_set_updated_at
before update on public.ai_recommendations
for each row execute function public.set_updated_at();

alter table public.ai_recommendations enable row level security;

create policy ai_recommendations_select
  on public.ai_recommendations for select to authenticated
  using (organization_id = public.current_organization_id());

create policy ai_recommendations_insert
  on public.ai_recommendations for insert to authenticated
  with check (organization_id = public.current_organization_id());

create policy ai_recommendations_update
  on public.ai_recommendations for update to authenticated
  using (organization_id = public.current_organization_id())
  with check (organization_id = public.current_organization_id());

-- ---------------------------------------------------------------------------
-- assistant_messages — org-scoped procurement Q&A history
-- ---------------------------------------------------------------------------
create table if not exists public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists assistant_messages_org_user_idx
  on public.assistant_messages (organization_id, user_id, created_at desc);

alter table public.assistant_messages enable row level security;

create policy assistant_messages_select
  on public.assistant_messages for select to authenticated
  using (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  );

create policy assistant_messages_insert
  on public.assistant_messages for insert to authenticated
  with check (
    organization_id = public.current_organization_id()
    and user_id = auth.uid()
  );
