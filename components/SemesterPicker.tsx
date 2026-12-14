"use client";

import { usePathname, useRouter } from "next/navigation";

export default function SemesterPicker({ semesters, current }: { semesters: string[]; current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  if (semesters.length === 0) return null;
  return (
    <label style={{ marginBottom: 0, minWidth: 180 }}>
      Semester
      <select
        value={current}
        onChange={(e) => router.push(`${pathname}?semester=${encodeURIComponent(e.target.value)}`)}
      >
        {semesters.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </label>
  );
}
