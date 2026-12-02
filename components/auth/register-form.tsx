"use client";

import Link from "next/link";
import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { registerAction, type ActionResult } from "@/lib/actions/auth";

const initialState: ActionResult = {};

export function RegisterForm() {
  const [state, formAction, pending] = useActionState(
    registerAction,
    initialState,
  );

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <BrandMark size="md" />
        <p className="text-body-sm text-muted-foreground">
          Procurement operations for manufacturing teams
        </p>
      </div>

      <section
        aria-label="Registration form"
        className="flex flex-col gap-4 rounded-md border border-outline-variant bg-card p-6"
      >
        <div>
          <h1 className="text-headline-md text-foreground">
            Create your account
          </h1>
          <p className="text-body-sm text-muted-foreground">
            Create an admin account and company workspace to get started.
          </p>
        </div>

        <form className="flex flex-col gap-3" action={formAction}>
          <div className="flex flex-col gap-1">
            <Label htmlFor="fullName">
              Full name <span className="text-danger">*</span>
            </Label>
            <Input
              id="fullName"
              name="fullName"
              placeholder="Rajesh Kulkarni"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="companyName">
              Company name <span className="text-danger">*</span>
            </Label>
            <Input
              id="companyName"
              name="companyName"
              placeholder="Kaveri Precision Components"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="email">
              Work email <span className="text-danger">*</span>
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="password">
              Password <span className="text-danger">*</span>
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              required
              minLength={8}
            />
            <span className="text-label-sm text-muted-foreground">
              Use at least 8 characters.
            </span>
          </div>
          <AuthFormMessage error={state.error} />
          <Button type="submit" className="mt-1 w-full" disabled={pending}>
            {pending ? "Creating account…" : "Continue to company setup"}
          </Button>
        </form>

        <div className="border-t border-outline-variant pt-3 text-center">
          <p className="text-body-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
