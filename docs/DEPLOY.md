# Pilot deployment (Vercel + Supabase)

Deploy VendorTrack for a real manufacturing pilot. Do not ship fake demo data into the production tenant.

## 1. Supabase production project

1. Create or choose a **production** Supabase project (separate from local/dev if possible).
2. Apply migrations (Phase 2 `0003_phase2.sql` + Phase 3 `0004_phase3.sql` — AI recommendations + assistant history):

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
```

3. Confirm Auth email templates / site URL match the Vercel production URL.
4. Copy **Project URL**, **anon key**, and **service role key**.

## 2. Vercel project

1. Import the Git repository into Vercel.
2. Framework preset: Next.js.
3. Set environment variables (Production + Preview as needed):

| Variable | Notes |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Production project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only; never expose |
| `CRON_SECRET` | Long random string (≥16 chars, not a placeholder) |
| `EMAIL_API_KEY` | Resend (or provider) API key |
| `EMAIL_FROM` | Verified sender, e.g. `VendorTrack <noreply@domain>` |
| `NEXT_PUBLIC_APP_URL` | `https://your-domain.vercel.app` |

4. Deploy. Confirm `vercel.json` cron (`0 3 * * *` → `/api/cron/reminders`) is enabled on the Production plan that supports Cron.
5. Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` — the same secret must be set in the project env.

## 3. Post-deploy smoke

Run the checklist in [`PILOT_CHECKLIST.md`](./PILOT_CHECKLIST.md) against the **production URL**.

Minimum smoke:

1. `/register` → create pilot company → onboarding → dashboard  
2. Invite one manager/executive  
3. Create supplier + multi-line PO  
4. Revise commitment + follow-up + partial delivery  
5. Dashboard KPIs update; CSV export downloads  
6. `GET /api/cron/reminders` without secret → **401**  
7. Second org cannot see pilot data ([`RLS_TEST.md`](./RLS_TEST.md))

## 4. Pilot sandbox vs production

- Optional seed/demo data: only in a **sandbox** Supabase project or throwaway org.  
- Never bake mock suppliers/POs into application code paths that run in production.  
- For the paying/pilot manufacturer: empty org after register; they enter real suppliers.

## 5. Rollback / ops notes

- Keep migration files immutable; ship forward fixes as new migrations.  
- Rotate `CRON_SECRET` and service role key if leaked; redeploy env.  
- Email failures are logged; in-app notifications still create when cron runs.
