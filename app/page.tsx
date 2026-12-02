import { redirect } from "next/navigation";

import { getWorkspace } from "@/lib/auth/workspace";

export const instant = false;

export default async function HomePage() {
  const workspace = await getWorkspace();
  if (!workspace) {
    redirect("/login");
  }
  if (!workspace.organization.onboarding_completed) {
    redirect("/onboarding");
  }
  redirect("/dashboard");
}
