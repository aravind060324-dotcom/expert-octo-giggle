import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");

const FORBIDDEN_IN_UI = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "createAdminClient",
] as const;

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry.startsWith(".")) continue;
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full, files);
      continue;
    }
    if (/\.(ts|tsx|js|jsx)$/.test(entry)) files.push(full);
  }
  return files;
}

describe("service-role client isolation", () => {
  it("never imports admin/service-role into UI components", () => {
    const offenders: string[] = [];
    const componentsDir = path.join(ROOT, "components");

    for (const file of walk(componentsDir)) {
      const source = readFileSync(file, "utf8");
      for (const token of FORBIDDEN_IN_UI) {
        if (source.includes(token)) {
          offenders.push(`${path.relative(ROOT, file)} contains ${token}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("never uses service-role in app pages/layouts", () => {
    const offenders: string[] = [];
    const appDir = path.join(ROOT, "app");

    for (const file of walk(appDir)) {
      const rel = path.relative(ROOT, file);
      if (rel.includes(path.join("app", "api"))) continue;
      if (file.endsWith(`${path.sep}route.ts`)) continue;

      const source = readFileSync(file, "utf8");
      for (const token of FORBIDDEN_IN_UI) {
        if (source.includes(token)) {
          offenders.push(`${rel} contains ${token}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("keeps browser client anon-only and admin server-only", () => {
    const browserClient = readFileSync(
      path.join(ROOT, "lib/supabase/client.ts"),
      "utf8",
    );
    expect(browserClient).not.toContain("SERVICE_ROLE");
    expect(browserClient).not.toContain("createAdminClient");

    const admin = readFileSync(path.join(ROOT, "lib/supabase/admin.ts"), "utf8");
    expect(admin).toMatch(/NEVER import this module from client/i);
    expect(admin).toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});
