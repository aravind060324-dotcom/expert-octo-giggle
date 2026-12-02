import { describe, expect, it } from "vitest";

import { normalizeHeader, parseTabularFile } from "@/lib/import/parse-tabular";

describe("parse-tabular", () => {
  it("normalizes headers", () => {
    expect(normalizeHeader("Supplier Name")).toBe("supplier_name");
    expect(normalizeHeader("PO-Number")).toBe("po_number");
  });

  it("parses a minimal CSV buffer", () => {
    const csv = "name,email\nAcme,a@acme.com\n";
    const buffer = new TextEncoder().encode(csv).buffer;
    const result = parseTabularFile(buffer, "suppliers.csv");
    expect(result.error).toBeUndefined();
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.name).toBe("Acme");
    expect(result.rows[0]?.email).toBe("a@acme.com");
  });
});
