import { NextResponse } from "next/server";

import { authorizeCronRequest } from "@/lib/cron/authorize";
import { runReminderJob } from "@/lib/cron/reminders";
import { createAdminClient } from "@/lib/supabase/admin";

/** Allow full org scans before Vercel function timeout (Hobby/Pro defaults). */
export const maxDuration = 60;

export async function GET(request: Request) {
  if (!authorizeCronRequest(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const summary = await runReminderJob(admin);
    return NextResponse.json({ ok: true, summary });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Reminder job failed";
    console.error("[cron/reminders]", message);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
