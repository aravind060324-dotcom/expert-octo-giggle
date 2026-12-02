"use server";

import { redirect } from "next/navigation";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

export type ActionResult = {
  error?: string;
  success?: string;
};

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function registerAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = registerSchema.safeParse({
    fullName: formString(formData, "fullName"),
    email: formString(formData, "email"),
    password: formString(formData, "password"),
    companyName: formString(formData, "companyName"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const { fullName, email, password, companyName } = parsed.data;

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return {
      error:
        "Server is missing Supabase credentials. Copy .env.example to .env.local and fill the keys.",
    };
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (createError || !created.user) {
    return { error: createError?.message ?? "Could not create account" };
  }

  const userId = created.user.id;

  const { data: organization, error: orgError } = await admin
    .from("organizations")
    .insert({
      name: companyName,
      onboarding_completed: false,
    })
    .select("id")
    .single();

  if (orgError || !organization) {
    await admin.auth.admin.deleteUser(userId);
    return { error: orgError?.message ?? "Could not create organization" };
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: userId,
    organization_id: organization.id,
    full_name: fullName,
    role: "admin",
    email,
  });

  if (profileError) {
    await admin.from("organizations").delete().eq("id", organization.id);
    await admin.auth.admin.deleteUser(userId);
    return { error: profileError.message };
  }

  await admin.from("audit_logs").insert({
    organization_id: organization.id,
    actor_id: userId,
    action: "organization.created",
    entity_type: "organization",
    entity_id: organization.id,
    after_data: { name: companyName },
  });

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    return {
      error:
        "Account created, but sign-in failed. Try logging in with your email and password.",
    };
  }

  redirect("/onboarding");
}

export async function loginAction(
  _prev: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formString(formData, "email"),
    password: formString(formData, "password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { error: error.message };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Sign-in succeeded but no user session was found." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("organization_id")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) {
    redirect("/login");
  }

  const { data: organization } = await supabase
    .from("organizations")
    .select("onboarding_completed")
    .eq("id", profile.organization_id)
    .maybeSingle();

  if (!organization?.onboarding_completed) {
    redirect("/onboarding");
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
