-- Allow org members to create in-app notifications for teammates
-- (commitment revisions, follow-up assignments, etc.).
-- Cron / system jobs use the service role and bypass RLS.

create policy notifications_insert_same_org
  on public.notifications for insert to authenticated
  with check (organization_id = public.current_organization_id());
