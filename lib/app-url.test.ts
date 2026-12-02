import { describe, expect, it } from "vitest";

import { resolveAppUrl } from "@/lib/app-url";

describe("resolveAppUrl", () => {
  it("prefers NEXT_PUBLIC_APP_URL when set", () => {
    expect(
      resolveAppUrl({
        NEXT_PUBLIC_APP_URL: "https://app.example.com/",
      }),
    ).toBe("https://app.example.com");
  });

  it("falls back to VERCEL_URL", () => {
    expect(
      resolveAppUrl({
        VERCEL: "1",
        VERCEL_URL: "vendortrack.vercel.app",
      }),
    ).toBe("https://vendortrack.vercel.app");
  });

  it("ignores localhost APP_URL on Vercel in favor of VERCEL_URL", () => {
    expect(
      resolveAppUrl({
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        VERCEL: "1",
        VERCEL_URL: "vendortrack.vercel.app",
      }),
    ).toBe("https://vendortrack.vercel.app");
  });

  it("returns undefined when nothing usable is configured", () => {
    expect(resolveAppUrl({})).toBeUndefined();
  });
});
