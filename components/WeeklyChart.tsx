import { fmtHours, type RecordRow } from "@/lib/hours";

/** Monday of the week containing an ISO date (YYYY-MM-DD), as YYYY-MM-DD. */
function weekStart(iso: string) {
  const d = new Date(iso + "T00:00:00Z");
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

function label(iso: string) {
  return new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Simple bar chart: chapter service hours per week of the semester. */
export default function WeeklyChart({ records }: { records: RecordRow[] }) {
  const totals = new Map<string, number>();
  for (const r of records) {
    if (!r.service_date) continue;
    const w = weekStart(r.service_date);
    totals.set(w, (totals.get(w) ?? 0) + r.hours);
  }
  if (totals.size === 0) return <p className="muted">No dated records yet.</p>;

  // Fill in empty weeks between the first and last week.
  const keys = [...totals.keys()].sort();
  const weeks: { week: string; hours: number }[] = [];
  for (let d = new Date(keys[0] + "T00:00:00Z"); d.toISOString().slice(0, 10) <= keys[keys.length - 1]; d.setUTCDate(d.getUTCDate() + 7)) {
    const k = d.toISOString().slice(0, 10);
    weeks.push({ week: k, hours: totals.get(k) ?? 0 });
  }

  const W = 760, H = 240, padL = 8, padR = 8, padT = 22, padB = 30;
  const max = Math.max(...weeks.map((w) => w.hours), 1);
  const slot = (W - padL - padR) / weeks.length;
  const barW = Math.max(4, Math.min(48, slot * 0.7));
  const labelEvery = Math.ceil(weeks.length / 10);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Chapter service hours per week">
        <line className="axis" x1={padL} x2={W - padR} y1={H - padB} y2={H - padB} />
        {weeks.map((w, i) => {
          const h = ((H - padT - padB) * w.hours) / max;
          const x = padL + i * slot + (slot - barW) / 2;
          const y = H - padB - h;
          return (
            <g key={w.week}>
              <rect className="bar" x={x} y={y} width={barW} height={h} rx={3}>
                <title>{`Week of ${label(w.week)}: ${fmtHours(w.hours)} hours`}</title>
              </rect>
              {w.hours > 0 && (
                <text className="val" x={x + barW / 2} y={y - 5} textAnchor="middle">
                  {fmtHours(w.hours)}
                </text>
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - padB + 16} textAnchor="middle">
                  {label(w.week)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
