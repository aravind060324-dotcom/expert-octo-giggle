"use client";

import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  completeOnboardingAction,
  type ActionResult,
} from "@/lib/actions/organization";

const initialState: ActionResult = {};

export function OnboardingForm({
  defaultCompanyName,
}: {
  defaultCompanyName?: string;
}) {
  const [state, formAction, pending] = useActionState(
    completeOnboardingAction,
    initialState,
  );

  return (
    <div className="flex w-full max-w-xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <BrandMark />
        <span className="text-label-md text-muted-foreground">
          Workspace setup
        </span>
      </div>

      <section
        aria-label="Company profile form"
        className="flex flex-col gap-4 rounded-md border border-outline-variant bg-card p-6"
      >
        <div className="border-b border-outline-variant pb-3">
          <h1 className="text-headline-md text-foreground">
            Set up your company workspace
          </h1>
          <p className="text-body-sm text-muted-foreground">
            This profile appears on purchase orders and supplier communications.
          </p>
        </div>

        <form className="flex flex-col gap-3" action={formAction}>
          <div className="flex flex-col gap-1">
            <Label htmlFor="companyName">
              Company name <span className="text-danger">*</span>
            </Label>
            <Input
              id="companyName"
              name="companyName"
              defaultValue={defaultCompanyName}
              placeholder="e.g., Kaveri Precision Components Pvt. Ltd."
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <Label htmlFor="industry">Industry</Label>
              <Input
                id="industry"
                name="industry"
                placeholder="Automotive & precision machining"
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="contact">Contact phone</Label>
              <Input
                id="contact"
                name="contact"
                placeholder="+91 20 2712 4400"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="address">Plant / Office address</Label>
            <textarea
              id="address"
              name="address"
              rows={3}
              placeholder="Plot B-42, Chakan MIDC Phase II, Pune, Maharashtra 410501"
              className="w-full rounded border border-outline-variant bg-card px-3 py-2 text-body-md text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </div>

          <AuthFormMessage error={state.error} />
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Create workspace"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
