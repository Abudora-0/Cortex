import { readPdf, type PdfBox, type PdfPage, type PdfText } from "./pdf";

// The department timetable has one page per semester and intake, one grid per
// section, and a legend that names each course code.

export interface TimetableClass {
  code: string;
  room: string | null;
  day: number; // 0 = Monday
  startMin: number;
  endMin: number;
}

export interface TimetableSection {
  name: string;
  classes: TimetableClass[];
}

export interface Timetable {
  semester: number;
  group: string; // "Session", or a separate program such as "Gaming"
  intake: string; // "2025", or "2025(S)" for a spring intake
  shift: string;
  term: string;
  sections: TimetableSection[];
  courses: Record<string, { title: string; teachers: string }>;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TITLE =
  /^(\d+)(?:st|nd|rd|th)\s+Semester\s+(.+?)\s+(\d{4}(?:\(S\))?)\s+(Morning|Afternoon|Evening)\s+(.+)$/;
const SECTION = /^Section:\s*(\S+)/;
const TIME = /^(\d{1,2}):(\d{2})$/;

const inside = (value: number, start: number, size: number) => value >= start && value <= start + size;

// "IR(R18)" and "FE(102)(N2)": the last brackets hold the room.
export function splitCell(text: string): { code: string; room: string | null } {
  const match = text.trim().match(/^(.+)\(([^()]*)\)?$/);
  return match
    ? { code: match[1].trim(), room: match[2].trim() || null }
    : { code: text.trim(), room: null };
}

export function parsePage({ texts, boxes }: PdfPage): Timetable | null {
  const title = texts.map((t) => t.text.trim().match(TITLE)).find(Boolean);
  if (!title) return null;

  const labels = texts.flatMap((t) => {
    const name = t.text.match(SECTION)?.[1];
    return name ? [{ name, y: t.y }] : [];
  });
  const times = texts.flatMap((t) => {
    const m = t.text.trim().match(TIME);
    return m ? [{ x: t.x, y: t.y, min: Number(m[1]) * 60 + Number(m[2]) }] : [];
  });
  const days = texts.flatMap((t) => {
    const day = DAYS.indexOf(t.text.trim());
    return day < 0 ? [] : [{ day, y: t.y }];
  });
  if (!labels.length || !times.length || !days.length) return null;

  const sections = labels
    .sort((a, b) => b.y - a.y)
    .map((label) => ({ ...label, classes: [] as TimetableClass[] }));

  const add = (day: number, y: number, pick: (header: typeof times) => typeof times, text: string) => {
    // The nearest section label above the class owns it.
    const section = [...sections].reverse().find((s) => s.y > y);
    if (!section || !text.trim()) return;
    const headerY = Math.max(...times.filter((t) => t.y < section.y).map((t) => t.y));
    const hours = pick(times.filter((t) => t.y === headerY)).map((t) => t.min);
    if (!hours.length) return;
    section.classes.push({
      ...splitCell(text),
      day,
      startMin: Math.min(...hours),
      endMin: Math.max(...hours) + 60,
    });
  };
  const within = (t: PdfText, box: PdfBox) => inside(t.x, box.x, box.w) && inside(t.y, box.y, box.h);

  for (const box of boxes) {
    const day = days.find((d) => inside(d.y, box.y, box.h));
    if (!day) continue;
    const text = texts.filter((t) => within(t, box)).map((t) => t.text);
    // A merged cell covers one header per hour.
    add(day.day, box.y, (header) => header.filter((t) => inside(t.x, box.x, box.w)), text.join(" "));
  }
  // Hand edits can leave a class with no cell behind it: take it as one hour
  // under the closest header.
  for (const t of texts) {
    if (!/\(/.test(t.text) || boxes.some((box) => within(t, box))) continue;
    const day = days.find((d) => Math.abs(d.y - t.y) < 6);
    if (!day) continue;
    const distance = (header: { x: number }) => Math.abs(header.x - t.x);
    add(day.day, t.y, (header) => [...header].sort((a, b) => distance(a) - distance(b)).slice(0, 1), t.text);
  }

  // The legend sits under the last grid: code, course name, teachers.
  const bottom = Math.min(...days.map((d) => d.y));
  const rows = new Map<number, typeof texts>();
  for (const t of texts) {
    if (t.y >= bottom - 8) continue;
    const key = Math.round(t.y);
    rows.set(key, [...(rows.get(key) ?? []), t]);
  }
  const courses: Timetable["courses"] = {};
  for (const row of rows.values()) {
    if (row.length < 3) continue;
    const [code, name, ...teachers] = [...row].sort((a, b) => a.x - b.x).map((t) => t.text.trim());
    courses[code] = { title: name, teachers: teachers.join(" ") };
  }

  const [, semester, group, intake, shift, term] = title;
  return {
    semester: Number(semester),
    group,
    intake,
    shift,
    term,
    courses,
    sections: sections.map(({ name, classes }) => ({
      name,
      classes: classes.sort((a, b) => a.day - b.day || a.startMin - b.startMin),
    })),
  };
}

export async function parseTimetable(bytes: Uint8Array): Promise<Timetable[]> {
  const pages = await readPdf(bytes);
  return pages
    .map(parsePage)
    .filter((page): page is Timetable => !!page && page.sections.some((s) => s.classes.length))
    .sort((a, b) => a.semester - b.semester || a.group.localeCompare(b.group) || a.shift.localeCompare(b.shift));
}

/** The teacher for one section, from "Dr. A (A+B); Mr. C (D)". */
export function teacherFor(teachers: string, section: string): string {
  const parts = teachers.split(";").map((part) => part.trim());
  const named = parts.find((part) => part.match(/\(([A-Z+ ]+)\)\s*$/)?.[1].split(/[+\s]+/).includes(section));
  return (named ?? teachers).replace(/\s*\([A-Z+ ]+\)\s*$/, "").trim();
}

/** Index of the page that best fits what the LMS says about the student. */
export function bestMatch(
  pages: Timetable[],
  student: { semester: number | null; roll: string | null; program: string | null },
): number {
  const year = student.roll?.match(/^\d{4}/)?.[0];
  const gaming = /gam/i.test(student.program ?? "");
  const score = (page: Timetable) =>
    (page.semester === student.semester ? 4 : 0) +
    (year && page.intake.startsWith(year) ? 2 : 0) +
    (/gam/i.test(page.group) === gaming ? 1 : 0) +
    // The program name ends like "(Fall-Morning)".
    (student.program?.includes(page.shift) ? 1 : 0);
  return pages.reduce((best, page, i) => (score(page) > score(pages[best]) ? i : best), 0);
}
