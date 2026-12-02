"use client";

import Link from "next/link";
import { useActionState } from "react";

import { AuthFormMessage } from "@/components/auth/auth-form-message";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAction, type ActionResult } from "@/lib/actions/auth";

const initialState: ActionResult = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <div className="flex w-full max-w-md flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <BrandMark size="md" />
        <p className="text-body-sm text-muted-foreground">
          Never miss a supplier commitment again.
        </p>
      </div>

      <section
        aria-label="Sign in form"
        className="flex flex-col gap-4 rounded-md border border-outline-variant bg-card p-6"
      >
        <div>
          <h1 className="text-headline-md text-foreground">
            Sign in to your workspace
          </h1>
          <p className="text-body-sm text-muted-foreground">
            Enter your work email and password to continue.
          </p>
        </div>

        <form className="flex flex-col gap-3" action={formAction}>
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
              autoComplete="current-password"
              required
            />
          </div>
          <AuthFormMessage error={state.error} />
          <Button type="submit" className="mt-1 w-full" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </form>

        <div className="border-t border-outline-variant pt-3 text-center">
          <p className="text-body-sm text-muted-foreground">
            New to VendorTrack?{" "}
            <Link
              href="/register"
              className="font-medium text-primary hover:underline"
            >
              Create a company workspace
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
