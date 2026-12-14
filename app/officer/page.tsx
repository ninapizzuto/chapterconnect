import Link from "next/link";
import { requireOfficer } from "@/lib/auth";
import { fetchSemesterRecords, fmtHours, pctOf, statusClass, statusFor, type Status } from "@/lib/hours";
import { currentSemesterParts, getSemesters, pickSemester, splitSemester, TERMS } from "@/lib/semesters";
import { clearSemesterRecords, setRequiredHours } from "./actions";
import SemesterPicker from "@/components/SemesterPicker";
import SubmitButton from "@/components/SubmitButton";
import WeeklyChart from "@/components/WeeklyChart";

type MemberRow = { email: string; name: string; signedUp: boolean; hours: number; status: Status };

export default async function OfficerDashboard({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; error?: string }>;
}) {
  const { supabase } = await requireOfficer();
  const { semester: requested, error } = await searchParams;

  const semesters = await getSemesters(supabase);
  const current = pickSemester(semesters, requested);
  const parts = current ? splitSemester(current.name) : currentSemesterParts();

  const requiredForm = (
    <form action={setRequiredHours} className="row">
      <label>
        Term
        <select name="term" defaultValue={parts.term}>
          {TERMS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Year
        <input name="year" type="number" min={2000} max={2100} defaultValue={parts.year} required />
      </label>
      <label>
        Required hours
        <input
          name="required_hours"
          type="number"
          min={0}
          max={1000}
          step={0.5}
          defaultValue={current?.required_hours ?? 10}
          required
        />
      </label>
      <SubmitButton pendingText="Saving…">Save</SubmitButton>
    </form>
  );

  if (!current) {
    return (
      <>
        <h1>Chapter dashboard</h1>
        {error && <div className="alert error">{error}</div>}
        <div className="card">
          <h2>Get started</h2>
          <p className="muted">
            <Link href="/officer/upload">Upload a GivePulse export</Link>, or create a semester by setting its required hours:
          </p>
          {requiredForm}
        </div>
      </>
    );
  }

  const [records, profilesRes] = await Promise.all([
    fetchSemesterRecords(supabase, current.id),
    supabase.from("profiles").select("email, full_name, role"),
  ]);
  const profiles = profilesRes.data ?? [];
  const required = current.required_hours;

  // Roster = every member account + every email that appears in the uploaded records.
  const roster = new Map<string, { name: string | null; signedUp: boolean; hours: number }>();
  for (const p of profiles) {
    if (p.role === "member") roster.set(p.email, { name: p.full_name, signedUp: true, hours: 0 });
  }
  for (const r of records) {
    const entry = roster.get(r.email);
    if (entry) {
      entry.hours += r.hours;
      entry.name ??= r.member_name;
    } else {
      const p = profiles.find((x) => x.email === r.email);
      roster.set(r.email, { name: p?.full_name ?? r.member_name, signedUp: Boolean(p), hours: r.hours });
    }
  }

  const rows: MemberRow[] = [...roster.entries()]
    .map(([email, m]) => ({
      email,
      name: m.name || email,
      signedUp: m.signedUp,
      hours: m.hours,
      status: statusFor(m.hours, required),
    }))
    .sort((a, b) => a.hours - b.hours || a.name.localeCompare(b.name));

  const totalHours = rows.reduce((s, r) => s + r.hours, 0);
  const avg = rows.length ? totalHours / rows.length : 0;
  const metCount = required > 0 ? rows.filter((r) => r.hours >= required).length : 0;
  const metPct = rows.length && required > 0 ? Math.round((metCount / rows.length) * 100) : null;
  const counts = { "On Track": 0, Approaching: 0, Behind: 0 } as Record<Status, number>;
  rows.forEach((r) => counts[r.status]++);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Chapter dashboard</h1>
          <div className="muted">
            {current.name} · {required > 0 ? `${fmtHours(required)} hours required` : "no requirement set yet"}
          </div>
        </div>
        <div className="row">
          <SemesterPicker semesters={semesters.map((s) => s.name)} current={current.name} />
          <Link href="/officer/upload" className="btn" style={{ margin: 0 }}>
            Upload export
          </Link>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="stats">
        <div className="stat">
          <div className="label">Total chapter hours</div>
          <div className="value">{fmtHours(totalHours)}</div>
        </div>
        <div className="stat">
          <div className="label">Average per member</div>
          <div className="value">{fmtHours(Math.round(avg * 10) / 10)}</div>
        </div>
        <div className="stat">
          <div className="label">Met requirement</div>
          <div className="value">{metPct === null ? "—" : `${metPct}%`}</div>
          <div className="small muted">
            {required > 0 ? `${metCount} of ${rows.length} members` : "set required hours below"}
          </div>
        </div>
        <div className="stat">
          <div className="label">Status</div>
          <div className="small" style={{ paddingTop: 6, display: "grid", gap: 4 }}>
            <span><span className="badge ok">On Track</span> {counts["On Track"]}</span>
            <span><span className="badge warn">Approaching</span> {counts.Approaching}</span>
            <span><span className="badge bad">Behind</span> {counts.Behind}</span>
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Members ({rows.length})</h2>
        {rows.length === 0 ? (
          <p className="muted">No members or records yet for {current.name}.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th className="num">Completed</th>
                  <th className="num">Remaining</th>
                  <th>Progress</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.email}>
                    <td>
                      {r.name}
                      {!r.signedUp && <div className="small muted">no account yet</div>}
                    </td>
                    <td className="small">{r.email}</td>
                    <td className="num">{fmtHours(r.hours)}</td>
                    <td className="num">{required > 0 ? fmtHours(Math.max(0, required - r.hours)) : "—"}</td>
                    <td>
                      <div className={`progress mini ${statusClass(r.status)}`} title={`${pctOf(r.hours, required)}%`}>
                        <div style={{ width: `${pctOf(r.hours, required)}%` }} />
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${statusClass(r.status)}`}>{r.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ marginBottom: 0 }}>
          On Track = 75%+ of required hours · Approaching = 50–74% · Behind = under 50%.
        </p>
      </div>

      <div className="card">
        <h2>Chapter hours by week</h2>
        <WeeklyChart records={records} />
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Required hours</h2>
          {requiredForm}
        </div>
        <div className="card">
          <h2>Start over for {current.name}</h2>
          <p className="small muted">
            Deletes every uploaded service record for this semester (the required hours stay). Use this if an upload was
            wrong, then upload the latest GivePulse export again.
          </p>
          <form action={clearSemesterRecords}>
            <input type="hidden" name="semester_id" value={current.id} />
            <input type="hidden" name="semester" value={current.name} />
            <label className="check">
              <input type="checkbox" name="confirm" value="yes" required /> I understand this can't be undone
            </label>
            <SubmitButton className="danger" pendingText="Deleting…">
              Delete {current.name} records
            </SubmitButton>
          </form>
        </div>
      </div>
    </>
  );
}
