import * as XLSX from "xlsx";

export type TabularRow = Record<string, string>;

/** Normalize header keys: trim, lower-case, spaces → underscores. */
export function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s\-]+/g, "_")
    .replace(/[^\w]/g, "");
}

export function parseTabularFile(
  buffer: ArrayBuffer,
  fileName: string,
): { rows: TabularRow[]; error?: string } {
  try {
    const lower = fileName.toLowerCase();
    const workbook = XLSX.read(buffer, {
      type: "array",
      raw: false,
      cellDates: true,
    });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return { rows: [], error: "Workbook has no sheets" };
    const sheet = workbook.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: "",
      raw: false,
    });

    if (!lower.endsWith(".csv") && !lower.endsWith(".xlsx") && !lower.endsWith(".xls")) {
      // Still accept if parsed; Excel/CSV both go through XLSX.
    }

    const rows: TabularRow[] = json.map((row) => {
      const out: TabularRow = {};
      for (const [key, value] of Object.entries(row)) {
        out[normalizeHeader(key)] = String(value ?? "").trim();
      }
      return out;
    });

    return { rows: rows.filter((row) => Object.values(row).some(Boolean)) };
  } catch (error) {
    return {
      rows: [],
      error: error instanceof Error ? error.message : "Could not parse file",
    };
  }
}

export type ImportIssue = {
  row: number;
  field?: string;
  message: string;
};

export type ImportReport = {
  totalRows: number;
  created: number;
  skipped: number;
  failed: number;
  issues: ImportIssue[];
};
