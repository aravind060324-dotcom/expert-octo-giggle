import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import type { Organization, Profile, WorkspaceContext } from "@/lib/types/database";

export async function getWorkspace(): Promise<WorkspaceContext | null> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return null;
  }

  const { data: organization, error: orgError } = await supabase
    .from("organizations")
    .select("*")
    .eq("id", profile.organization_id)
    .maybeSingle();

  if (orgError || !organization) {
    return null;
  }

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    profile: profile as Profile,
    organization: organization as Organization,
  };
}

export async function requireWorkspace(): Promise<WorkspaceContext> {
  const workspace = await getWorkspace();
  if (!workspace) {
    redirect("/login");
  }
  if (!workspace.organization.onboarding_completed) {
    redirect("/onboarding");
  }
  return workspace;
}

export async function requireAdmin(): Promise<WorkspaceContext> {
  const workspace = await requireWorkspace();
  if (workspace.profile.role !== "admin") {
    redirect("/dashboard");
  }
  return workspace;
}
