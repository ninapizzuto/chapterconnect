// Creates GivePulse-style demo exports for ChapterConnect.
// Run with:  npm run sample
//
//   sample-data/givepulse-fall-2026.xlsx         10 fake members, Fall 2026 (+1 declined row)
//   sample-data/givepulse-fall-2026-later.xlsx   the same rows plus 6 newer ones
//                                                (uploading it after the first adds only the 6 new rows)
//
// All people and emails are fake (example.com).
import ExcelJS from "exceljs";
import { mkdirSync } from "node:fs";

const members = [
  // first, last, hours entries (they add up to the member's total)
  ["Avery", "Johnson", [3, 4, 2.5, 4.5]],   // 14   On Track (met)
  ["Jordan", "Martinez", [4, 3, 5]],        // 12   On Track (met)
  ["Taylor", "Nguyen", [2.5, 3, 5]],        // 10.5 On Track (met)
  ["Morgan", "Patel", [3, 3, 3]],           // 9    On Track
  ["Riley", "Thompson", [4, 2, 2]],         // 8    On Track
  ["Casey", "Kim", [3.5, 3.5]],             // 7    Approaching
  ["Jamie", "Rodriguez", [2, 4]],           // 6    Approaching
  ["Quinn", "Anderson", [2.5, 2.5]],        // 5    Approaching
  ["Drew", "Wilson", [3]],                  // 3    Behind
  ["Skyler", "Brooks", [1.5]],              // 1.5  Behind
];

const opportunities = [
  "Pullman Community Food Bank",
  "Palouse Habitat for Humanity Build",
  "Campus Clean-Up Day",
  "Animal Shelter Dog Walking",
  "Reading Buddies at Franklin Elementary",
  "Blood Drive Volunteer",
  "Senior Center Game Night",
];

// Deterministic "random" so the files are the same every time.
let seed = 325;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

const semesterStart = Date.UTC(2026, 7, 24); // Aug 24, 2026
const semesterDays = 100;                    // through early December
const dateIn = (fromDay, toDay) =>
  new Date(semesterStart + Math.floor(fromDay + rand() * (toDay - fromDay)) * 86400000);

function baseRows() {
  const rows = [];
  for (const [first, last, entries] of members) {
    const email = `${first}.${last}@example.com`.toLowerCase();
    entries.forEach((hours, i) => {
      const slice = semesterDays / entries.length;
      rows.push({ first, last, email, opportunity: pick(opportunities), date: dateIn(i * slice, (i + 1) * slice - 1), hours, status: "Verified" });
    });
  }
  // A declined entry: the app should skip it.
  rows.push({ first: "Drew", last: "Wilson", email: "drew.wilson@example.com", opportunity: "Campus Clean-Up Day", date: dateIn(40, 50), hours: 5, status: "Declined" });
  return rows;
}

const later = [
  ["Drew", "Wilson", 3],
  ["Skyler", "Brooks", 2],
  ["Quinn", "Anderson", 2.5],
  ["Casey", "Kim", 1],
  ["Jamie", "Rodriguez", 2],
  ["Taylor", "Nguyen", 1.5],
];

async function write(path, rows) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "ChapterConnect sample generator";
  const ws = wb.addWorksheet("Impacts");
  ws.columns = [
    { header: "First Name", key: "first", width: 14 },
    { header: "Last Name", key: "last", width: 14 },
    { header: "Email", key: "email", width: 32 },
    { header: "Group", key: "group", width: 22 },
    { header: "Opportunity", key: "opportunity", width: 38 },
    { header: "Start Date", key: "date", width: 13, style: { numFmt: "mm/dd/yyyy" } },
    { header: "Hours", key: "hours", width: 8 },
    { header: "Status", key: "status", width: 11 },
  ];
  ws.getRow(1).font = { bold: true };
  rows
    .slice()
    .sort((a, b) => a.date - b.date)
    .forEach((r) => ws.addRow({ ...r, group: "Alpha Beta Gamma (WSU)" }));
  await wb.xlsx.writeFile(path);
  console.log(`wrote ${path} (${rows.length} rows)`);
}

mkdirSync("sample-data", { recursive: true });
const rows = baseRows();
await write("sample-data/givepulse-fall-2026.xlsx", rows);

const laterRows = later.map(([first, last, hours]) => ({
  first, last, email: `${first}.${last}@example.com`.toLowerCase(),
  opportunity: pick(opportunities), date: dateIn(101, 106), hours, status: "Verified",
}));
await write("sample-data/givepulse-fall-2026-later.xlsx", [...rows, ...laterRows]);
