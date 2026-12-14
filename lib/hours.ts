import type { SupabaseClient } from "@supabase/supabase-js";

export type Status = "On Track" | "Approaching" | "Behind";

/** On Track >= 75% of required, Approaching 50-74%, Behind < 50%. */
export function statusFor(completed: number, required: number): Status {
  if (required <= 0) return "On Track";
  const pct = completed / required;
  if (pct >= 0.75) return "On Track";
  if (pct >= 0.5) return "Approaching";
  return "Behind";
}

export function statusClass(status: Status) {
  return status === "On Track" ? "ok" : status === "Approaching" ? "warn" : "bad";
}

export function fmtHours(n: number) {
  return Number(n.toFixed(2)).toString();
}

export function pctOf(completed: number, required: number) {
  if (required <= 0) return 100;
  return Math.min(100, Math.round((completed / required) * 100));
}

export type RecordRow = {
  email: string;
  member_name: string | null;
  opportunity: string | null;
  service_date: string | null;
  hours: number;
};

/** Reads every record for a semester (pages past Supabase's 1000-row limit). */
export async function fetchSemesterRecords(
  supabase: SupabaseClient,
  semesterId: number,
  email?: string
): Promise<RecordRow[]> {
  const pageSize = 1000;
  const out: RecordRow[] = [];
  for (let from = 0; ; from += pageSize) {
    let query = supabase
      .from("service_records")
      .select("email, member_name, opportunity, service_date, hours")
      .eq("semester_id", semesterId)
      .order("service_date", { ascending: true, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (email) query = query.eq("email", email.toLowerCase());
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    for (const r of data ?? []) out.push({ ...r, hours: Number(r.hours) } as RecordRow);
    if (!data || data.length < pageSize) break;
  }
  return out;
}
