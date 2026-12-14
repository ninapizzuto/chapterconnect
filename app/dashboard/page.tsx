import { requireUser } from "@/lib/auth";
import { fetchSemesterRecords, fmtHours, pctOf, statusClass, statusFor } from "@/lib/hours";
import { getSemesters, pickSemester } from "@/lib/semesters";
import SemesterPicker from "@/components/SemesterPicker";

export default async function MemberDashboard({ searchParams }: { searchParams: Promise<{ semester?: string }> }) {
  const { supabase, profile } = await requireUser();
  const { semester: requested } = await searchParams;

  const semesters = await getSemesters(supabase);
  const current = pickSemester(semesters, requested);
  const firstName = (profile.full_name ?? "").split(" ")[0] || "there";

  if (!current) {
    return (
      <>
        <h1>Hi, {firstName}</h1>
        <div className="card muted">No semesters yet. Once an officer uploads the GivePulse export, your hours show up here.</div>
      </>
    );
  }

  const records = await fetchSemesterRecords(supabase, current.id, profile.email);
  const completed = records.reduce((sum, r) => sum + r.hours, 0);
  const required = current.required_hours;
  const remaining = Math.max(0, required - completed);
  const pct = pctOf(completed, required);
  const status = statusFor(completed, required);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hi, {firstName}</h1>
          <div className="muted">Your service hours for {current.name}</div>
        </div>
        <SemesterPicker semesters={semesters.map((s) => s.name)} current={current.name} />
      </div>

      <div className="stats">
        <div className="stat">
          <div className="label">Completed</div>
          <div className="value">{fmtHours(completed)}</div>
        </div>
        <div className="stat">
          <div className="label">Required</div>
          <div className="value">{required > 0 ? fmtHours(required) : "—"}</div>
        </div>
        <div className="stat">
          <div className="label">Remaining</div>
          <div className="value">{required > 0 ? fmtHours(remaining) : "—"}</div>
        </div>
        <div className="stat">
          <div className="label">Status</div>
          <div className="value" style={{ fontSize: "1.1rem", paddingTop: 8 }}>
            <span className={`badge ${statusClass(status)}`}>{status}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
          <strong>Progress</strong>
          <span className="muted">
            {required > 0
              ? `${pct}% of ${fmtHours(required)} hours${completed >= required ? " — requirement met!" : ""}`
              : "Your officers haven't set a requirement yet."}
          </span>
        </div>
        <div
          className={`progress ${statusClass(status)}`}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label="Progress toward required hours"
        >
          <div style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="card">
        <h2>My service records</h2>
        {records.length === 0 ? (
          <p className="muted">
            No hours found for <strong>{profile.email}</strong> in {current.name}. If you logged hours on GivePulse,
            make sure it uses this same email, then ask an officer to upload the latest export.
          </p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Opportunity</th>
                  <th className="num">Hours</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => (
                  <tr key={i}>
                    <td>{r.service_date ?? "—"}</td>
                    <td>{r.opportunity ?? "—"}</td>
                    <td className="num">{fmtHours(r.hours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
