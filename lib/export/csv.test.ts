import { describe, expect, it } from "vitest";

import { csvEscape, toCsv } from "@/lib/export/csv";

describe("csvEscape (SEC-05 / UI-06)", () => {
  it("quotes commas and embedded quotes", () => {
    expect(csvEscape('Acme, "India" Pvt')).toBe('"Acme, ""India"" Pvt"');
  });

  it("neutralizes spreadsheet formula injection", () => {
    expect(csvEscape("=CMD()")).toBe("'=CMD()");
    expect(csvEscape("+1+1")).toBe("'+1+1");
    expect(csvEscape("-2+3")).toBe("'-2+3");
    expect(csvEscape("@SUM(A1)")).toBe("'@SUM(A1)");
  });

  it("builds RFC4180 rows", () => {
    const csv = toCsv(["Name", "Qty"], [["=1+1", 2], ["Acme, Co", 3]]);
    expect(csv).toContain("'=1+1,2");
    expect(csv).toContain('"Acme, Co",3');
  });
});
