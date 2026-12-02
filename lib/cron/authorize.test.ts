import { describe, expect, it } from "vitest";

import {
  authorizeCronRequest,
  isConfiguredCronSecret,
} from "@/lib/cron/authorize";

describe("isConfiguredCronSecret", () => {
  it("rejects missing, short, and placeholder secrets", () => {
    expect(isConfiguredCronSecret(undefined)).toBe(false);
    expect(isConfiguredCronSecret("short")).toBe(false);
    expect(isConfiguredCronSecret("generate_a_long_random_string")).toBe(false);
    expect(isConfiguredCronSecret("your_cron_secret_here")).toBe(false);
    expect(isConfiguredCronSecret("placeholder-secret-value")).toBe(false);
  });

  it("accepts a strong secret", () => {
    expect(isConfiguredCronSecret("vt_cron_prod_9f3a2c1b8e7d6")).toBe(true);
  });
});

describe("authorizeCronRequest", () => {
  const secret = "vt_cron_prod_9f3a2c1b8e7d6";

  it("returns 401-equivalent false without credentials", () => {
    const request = new Request("http://localhost:3000/api/cron/reminders");
    expect(authorizeCronRequest(request, secret)).toBe(false);
  });

  it("accepts Bearer authorization", () => {
    const request = new Request("http://localhost:3000/api/cron/reminders", {
      headers: { authorization: `Bearer ${secret}` },
    });
    expect(authorizeCronRequest(request, secret)).toBe(true);
  });

  it("accepts query secret for local dry-runs", () => {
    const request = new Request(
      `http://localhost:3000/api/cron/reminders?secret=${secret}`,
    );
    expect(authorizeCronRequest(request, secret, {})).toBe(true);
  });

  it("rejects query secret on Vercel (Bearer only)", () => {
    const request = new Request(
      `https://vendortrack.vercel.app/api/cron/reminders?secret=${secret}`,
    );
    expect(authorizeCronRequest(request, secret, { VERCEL: "1" })).toBe(false);
  });

  it("still accepts Bearer on Vercel", () => {
    const request = new Request(
      "https://vendortrack.vercel.app/api/cron/reminders",
      { headers: { authorization: `Bearer ${secret}` } },
    );
    expect(authorizeCronRequest(request, secret, { VERCEL: "1" })).toBe(true);
  });

  it("rejects wrong secret", () => {
    const request = new Request("http://localhost:3000/api/cron/reminders", {
      headers: { authorization: "Bearer wrong-secret-value-xx" },
    });
    expect(authorizeCronRequest(request, secret)).toBe(false);
  });
});
