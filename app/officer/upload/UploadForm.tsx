"use client";

import Link from "next/link";
import { useActionState } from "react";
import { uploadExport, type UploadResult } from "../actions";
import { TERMS } from "@/lib/semesters";

export default function UploadForm({ defaultTerm, defaultYear }: { defaultTerm: string; defaultYear: number }) {
  const [result, formAction, pending] = useActionState<UploadResult, FormData>(uploadExport, null);

  return (
    <>
      <form action={formAction} className="card">
        <div className="row">
          <label>
            Term
            <select name="term" defaultValue={defaultTerm}>
              {TERMS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Year
            <input name="year" type="number" min={2000} max={2100} defaultValue={defaultYear} required />
          </label>
        </div>
        <label>
          Excel file (.xlsx)
          <input
            name="file"
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            required
          />
        </label>
        <button type="submit" disabled={pending}>
          {pending ? "Uploading…" : "Upload"}
        </button>
      </form>

      {result && (
        <div className="card">
          <div className={`alert ${result.ok ? "success" : "error"}`}>{result.message}</div>
          {result.ok && (
            <>
              <ul className="tight">
                <li>Rows read: {result.rowsRead}</li>
                <li>New rows saved: {result.added}</li>
                <li>Already saved (skipped, not double-counted): {result.duplicates}</li>
                <li>Invalid rows skipped: {result.invalid?.length ?? 0}</li>
                <li>Emails matched to member accounts: {result.matchedMembers}</li>
              </ul>
              {result.unmatchedEmails && result.unmatchedEmails.length > 0 && (
                <details>
                  <summary>{result.unmatchedEmails.length} email(s) don&apos;t have an account yet</summary>
                  <p className="small muted">
                    Their hours are saved and will show up automatically once they sign up with that email.
                  </p>
                  <ul className="tight small">
                    {result.unmatchedEmails.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </details>
              )}
              <p>
                <Link href={`/officer?semester=${encodeURIComponent(result.semester ?? "")}`}>
                  View the {result.semester} dashboard →
                </Link>
              </p>
            </>
          )}
          {result.invalid && result.invalid.length > 0 && (
            <details>
              <summary>Skipped rows</summary>
              <ul className="tight small">
                {result.invalid.slice(0, 50).map((s) => (
                  <li key={s.row}>
                    Row {s.row}: {s.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </>
  );
}
