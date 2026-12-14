import { requireOfficer } from "@/lib/auth";
import { currentSemesterParts } from "@/lib/semesters";
import UploadForm from "./UploadForm";

export default async function UploadPage() {
  await requireOfficer();
  const { term, year } = currentSemesterParts();
  return (
    <>
      <h1>Upload GivePulse export</h1>
      <p className="muted">
        Export your group&apos;s impacts from GivePulse as Excel (.xlsx), pick the semester, and upload. Rows are matched to
        members by email. Uploading the same file again won&apos;t double-count anything, so it&apos;s safe to upload the
        newest full export each time.
      </p>
      <UploadForm defaultTerm={term} defaultYear={year} />
      <div className="card small muted">
        <strong>What the file needs:</strong> a header row with an <em>Email</em> column and an <em>Hours</em> column.
        Optional: <em>First Name</em>/<em>Last Name</em> (or <em>Name</em>), <em>Opportunity</em> (or <em>Event</em>),{" "}
        <em>Start Date</em> (or <em>Date</em>), <em>Status</em> (Declined/Rejected rows are skipped).
      </div>
    </>
  );
}
