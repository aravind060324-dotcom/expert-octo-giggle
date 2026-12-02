import { redirect } from "next/navigation";

import { OnboardingForm } from "@/components/auth/onboarding-form";
import { getWorkspace } from "@/lib/auth/workspace";

export const instant = false;

export default async function OnboardingPage() {
  const workspace = await getWorkspace();
  if (!workspace) {
    redirect("/login");
  }
  if (workspace.organization.onboarding_completed) {
    redirect("/dashboard");
  }

  return <OnboardingForm defaultCompanyName={workspace.organization.name} />;
}
