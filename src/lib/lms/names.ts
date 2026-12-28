const HONORIFICS = /^((?:(?:prof|dr|engr|mr|mrs|ms|miss|sir|madam)\.?\s+)+)/i;

// Instructor labels look like "Prof Dr Anwar Latif (Department of Physics)".
export function parseTeacherName(raw: string): {
  name: string;
  title: string | null;
  department: string | null;
} {
  let s = raw.trim();
  let department: string | null = null;
  const paren = s.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  if (paren) {
    s = paren[1].trim();
    department = paren[2].trim().replace(/^department of\s+/i, "").trim() || null;
  }
  let title: string | null = null;
  const t = s.match(HONORIFICS);
  if (t && s.length > t[1].length) {
    title = t[1].trim().replace(/\s+/g, " ");
    s = s.slice(t[1].length).trim();
  }
  return { name: s || raw.trim(), title, department };
}

const TERMS: Record<string, number> = { spring: 1, summer: 2, fall: 3, autumn: 3, winter: 4 };

/** Sort key for names like "Fall 2025". Other names go last, in `fallback` order. */
export function semesterKey(name: string, fallback = 0): number {
  const m = name.match(/(spring|summer|fall|autumn|winter)\D*(\d{4})/i);
  return m ? Number(m[2]) * 10 + TERMS[m[1].toLowerCase()] : 1_000_000 + fallback;
}
