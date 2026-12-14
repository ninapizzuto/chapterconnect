import type { SupabaseClient } from "@supabase/supabase-js";

export const TERMS = ["Spring", "Summer", "Fall"] as const;
export type Semester = { id: number; name: string; required_hours: number };

export function semesterName(term: unknown, year: unknown): string | null {
  const t = String(term ?? "");
  const y = Number(year);
  if (!(TERMS as readonly string[]).includes(t)) return null;
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return null;
  return `${t} ${y}`;
}

export function splitSemester(name: string): { term: string; year: number } {
  const [term, year] = name.split(" ");
  return { term, year: Number(year) };
}

/** Best guess for "this semester" based on today's date. */
export function currentSemesterParts(now = new Date()) {
  const m = now.getMonth();
  const term = m <= 4 ? "Spring" : m <= 6 ? "Summer" : "Fall";
  return { term, year: now.getFullYear() };
}

function sortKey(name: string) {
  const { term, year } = splitSemester(name);
  return year * 10 + Math.max(0, TERMS.indexOf(term as (typeof TERMS)[number]));
}

/** All semesters, newest first. */
export async function getSemesters(supabase: SupabaseClient): Promise<Semester[]> {
  const { data, error } = await supabase.from("semesters").select("id, name, required_hours");
  if (error) throw new Error(error.message);
  return (data ?? [])
    .map((s) => ({ id: Number(s.id), name: s.name as string, required_hours: Number(s.required_hours) }))
    .sort((a, b) => sortKey(b.name) - sortKey(a.name));
}

export function pickSemester(semesters: Semester[], requested?: string) {
  return semesters.find((s) => s.name === requested) ?? semesters[0] ?? null;
}

/** Find or create a semester by name and return it. */
export async function ensureSemester(supabase: SupabaseClient, name: string): Promise<Semester> {
  const { error: upsertError } = await supabase
    .from("semesters")
    .upsert({ name }, { onConflict: "name", ignoreDuplicates: true });
  if (upsertError) throw new Error(upsertError.message);
  const { data, error } = await supabase
    .from("semesters")
    .select("id, name, required_hours")
    .eq("name", name)
    .single();
  if (error) throw new Error(error.message);
  return { id: Number(data.id), name: data.name, required_hours: Number(data.required_hours) };
}
