import ExcelJS from "exceljs";

/** One usable service row from a GivePulse-style export. */
export type ParsedRow = {
  email: string;
  name: string | null;
  opportunity: string | null;
  date: string | null; // YYYY-MM-DD
  hours: number;
  sourceId: string | null; // the file's own row ID, if it has one
};

export type SkippedRow = { row: number; reason: string };
export type ParseResult = { rows: ParsedRow[]; skipped: SkippedRow[] };

type Field = "email" | "first" | "last" | "name" | "hours" | "date" | "opportunity" | "status" | "id";

// Header names are compared after lower-casing and removing spaces/punctuation.
const ALIASES: Record<Field, string[]> = {
  email: ["email", "emailaddress", "useremail", "volunteeremail", "memberemail", "studentemail"],
  first: ["firstname", "first", "givenname"],
  last: ["lastname", "last", "surname", "familyname"],
  name: ["name", "fullname", "volunteername", "membername", "user", "username", "volunteer"],
  hours: ["hours", "totalhours", "hoursserved", "impacthours", "servicehours", "duration", "durationhours"],
  date: ["date", "startdate", "impactdate", "servicedate", "dateofservice", "start", "eventdate", "datetime"],
  opportunity: [
    "opportunity", "opportunityname", "opportunityevent", "event", "eventname", "eventtitle",
    "title", "project", "activity", "description",
  ],
  status: ["status", "verificationstatus", "verified", "approvalstatus"],
  id: ["id", "impactid", "recordid", "responseid", "entryid"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function unwrap(v: ExcelJS.CellValue): unknown {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) return unwrap((v as ExcelJS.CellFormulaValue).result as ExcelJS.CellValue);
    if ("richText" in v) return (v as ExcelJS.CellRichTextValue).richText.map((r) => r.text).join("");
    if ("text" in v) {
      const t = (v as ExcelJS.CellHyperlinkValue).text as unknown;
      if (t && typeof t === "object" && "richText" in (t as object)) {
        return (t as ExcelJS.CellRichTextValue).richText.map((r) => r.text).join("");
      }
      return t;
    }
    if ("error" in v) return null;
  }
  return v;
}

function text(v: ExcelJS.CellValue): string {
  const u = unwrap(v);
  if (u == null) return "";
  if (u instanceof Date) return u.toISOString();
  return String(u).trim();
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toIsoDate(v: ExcelJS.CellValue): string | null {
  const u = unwrap(v);
  if (u == null || u === "") return null;
  if (u instanceof Date) return isNaN(u.getTime()) ? null : u.toISOString().slice(0, 10);
  if (typeof u === "number") {
    // Excel serial date
    const d = new Date(Math.round((u - 25569) * 86400000));
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  const s = String(u).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) {
    const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    return `${year}-${pad(+m[1])}-${pad(+m[2])}`;
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toHours(v: ExcelJS.CellValue): number {
  const u = unwrap(v);
  if (typeof u === "number") return u;
  const n = parseFloat(String(u ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : NaN;
}

export async function parseExport(data: ArrayBuffer): Promise<ParseResult> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(data as unknown as ExcelJS.Buffer);
  } catch {
    throw new Error("That file couldn't be read as an Excel (.xlsx) workbook.");
  }
  const sheet = workbook.worksheets.find((ws) => ws.actualRowCount > 0);
  if (!sheet) throw new Error("The workbook is empty.");

  // Find the header row: first row (within 15) that has an email column and an hours column.
  let headerRow = 0;
  let cols: Partial<Record<Field, number>> = {};
  for (let r = 1; r <= Math.min(15, sheet.rowCount); r++) {
    const found: Partial<Record<Field, number>> = {};
    sheet.getRow(r).eachCell((cell, col) => {
      const h = norm(text(cell.value));
      if (!h) return;
      for (const field of Object.keys(ALIASES) as Field[]) {
        if (found[field] === undefined && ALIASES[field].includes(h)) found[field] = col;
      }
    });
    if (found.email !== undefined && found.hours !== undefined) {
      headerRow = r;
      cols = found;
      break;
    }
  }
  if (!headerRow) {
    throw new Error('Couldn\'t find the header row. The sheet needs an "Email" column and an "Hours" column.');
  }

  const rows: ParsedRow[] = [];
  const skipped: SkippedRow[] = [];
  const cell = (row: ExcelJS.Row, f: Field) => (cols[f] ? row.getCell(cols[f]!).value : null);

  for (let r = headerRow + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    if (!row.hasValues) continue;

    const email = text(cell(row, "email")).toLowerCase();
    const hours = toHours(cell(row, "hours"));
    const status = text(cell(row, "status")).toLowerCase();

    if (!email && !text(cell(row, "hours"))) continue; // blank-ish row
    if (!email.includes("@")) {
      skipped.push({ row: r, reason: "missing or invalid email" });
      continue;
    }
    if (!Number.isFinite(hours) || hours <= 0) {
      skipped.push({ row: r, reason: "missing or zero hours" });
      continue;
    }
    if (/declin|reject|denied/.test(status)) {
      skipped.push({ row: r, reason: `status is "${status}"` });
      continue;
    }

    const full = text(cell(row, "name"));
    const first = text(cell(row, "first"));
    const last = text(cell(row, "last"));
    const name = full || [first, last].filter(Boolean).join(" ") || null;

    rows.push({
      email,
      name,
      opportunity: text(cell(row, "opportunity")) || null,
      date: toIsoDate(cell(row, "date")),
      hours: Math.round(hours * 100) / 100,
      sourceId: text(cell(row, "id")) || null,
    });
  }

  return { rows, skipped };
}
