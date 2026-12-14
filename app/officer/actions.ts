"use server";

import { createHash } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOfficer } from "@/lib/auth";
import { parseExport, type SkippedRow } from "@/lib/parseExport";
import { ensureSemester, semesterName } from "@/lib/semesters";

export type UploadResult = {
  ok: boolean;
  message: string;
  semester?: string;
  rowsRead?: number;
  added?: number;
  duplicates?: number;
  invalid?: SkippedRow[];
  matchedMembers?: number;
  unmatchedEmails?: string[];
} | null;

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function uploadExport(_prev: UploadResult, formData: FormData): Promise<UploadResult> {
  const { supabase, user } = await requireOfficer();

  const semester = semesterName(formData.get("term"), formData.get("year"));
  if (!semester) return { ok: false, message: "Pick a semester (term and year)." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, message: "Choose an Excel file to upload." };
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { ok: false, message: "Upload an .xlsx file. If GivePulse gave you .csv or .xls, open it in Excel and Save As .xlsx." };
  }

  let parsed;
  try {
    parsed = await parseExport(await file.arrayBuffer());
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  if (parsed.rows.length === 0) {
    return { ok: false, message: "No usable rows found in the file.", invalid: parsed.skipped };
  }

  try {
    const sem = await ensureSemester(supabase, semester);

    // Fingerprint every row so re-uploading the same file never double-counts.
    // Identical rows inside one file get a counter (#1, #2) so real repeats are kept.
    const seen = new Map<string, number>();
    const records = parsed.rows.map((r) => {
      const base = r.sourceId
        ? `id:${r.sourceId}`
        : [r.email, r.date ?? "", (r.opportunity ?? "").toLowerCase(), r.hours.toFixed(2)].join("|");
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      return {
        semester_id: sem.id,
        email: r.email,
        member_name: r.name,
        opportunity: r.opportunity,
        service_date: r.date,
        hours: r.hours,
        row_hash: sha256(`${base}#${n}`),
      };
    });

    const { data: upload, error: uploadErr } = await supabase
      .from("uploads")
      .insert({ semester_id: sem.id, file_name: file.name, uploaded_by: user.id, rows_read: records.length })
      .select("id")
      .single();
    if (uploadErr) throw new Error(uploadErr.message);

    let added = 0;
    for (let i = 0; i < records.length; i += 500) {
      const chunk = records.slice(i, i + 500).map((r) => ({ ...r, upload_id: upload.id }));
      const { data, error } = await supabase
        .from("service_records")
        .upsert(chunk, { onConflict: "semester_id,row_hash", ignoreDuplicates: true })
        .select("id");
      if (error) throw new Error(error.message);
      added += data?.length ?? 0;
    }
    const duplicates = records.length - added;

    await supabase
      .from("uploads")
      .update({ rows_added: added, rows_duplicate: duplicates, rows_invalid: parsed.skipped.length })
      .eq("id", upload.id);

    // Which emails belong to people who already have accounts?
    const emails = [...new Set(records.map((r) => r.email))];
    const { data: profiles } = await supabase.from("profiles").select("email").in("email", emails);
    const known = new Set((profiles ?? []).map((p) => p.email as string));
    const unmatched = emails.filter((e) => !known.has(e));

    revalidatePath("/officer");
    revalidatePath("/dashboard");

    return {
      ok: true,
      message:
        added === 0
          ? `Nothing new: all ${records.length} rows were already saved for ${semester}.`
          : `Saved ${added} new row${added === 1 ? "" : "s"} for ${semester}.`,
      semester,
      rowsRead: records.length,
      added,
      duplicates,
      invalid: parsed.skipped,
      matchedMembers: emails.length - unmatched.length,
      unmatchedEmails: unmatched,
    };
  } catch (e) {
    return { ok: false, message: `Upload failed: ${(e as Error).message}` };
  }
}

export async function setRequiredHours(formData: FormData) {
  const { supabase } = await requireOfficer();
  const semester = semesterName(formData.get("term"), formData.get("year"));
  const hours = Number(formData.get("required_hours"));
  if (!semester || !Number.isFinite(hours) || hours < 0 || hours > 1000) {
    redirect(`/officer?error=${encodeURIComponent("Enter a semester and a required-hours number between 0 and 1000.")}`);
  }
  const { error } = await supabase
    .from("semesters")
    .upsert({ name: semester, required_hours: hours }, { onConflict: "name" });
  if (error) redirect(`/officer?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/officer");
  revalidatePath("/dashboard");
  redirect(`/officer?semester=${encodeURIComponent(semester)}`);
}

export async function clearSemesterRecords(formData: FormData) {
  const { supabase } = await requireOfficer();
  const semesterId = Number(formData.get("semester_id"));
  const semester = String(formData.get("semester") ?? "");
  if (formData.get("confirm") !== "yes" || !Number.isInteger(semesterId)) {
    redirect(`/officer?semester=${encodeURIComponent(semester)}&error=${encodeURIComponent("Tick the box to confirm.")}`);
  }
  const { error } = await supabase.from("service_records").delete().eq("semester_id", semesterId);
  if (error) redirect(`/officer?semester=${encodeURIComponent(semester)}&error=${encodeURIComponent(error.message)}`);
  revalidatePath("/officer");
  revalidatePath("/dashboard");
  redirect(`/officer?semester=${encodeURIComponent(semester)}`);
}
