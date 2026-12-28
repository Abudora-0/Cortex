const LAB = /\s+lab$/i;

// "Computer Organisation & Assembly" and "Computer Organization and Assembly"
// are the same course.
const titleKey = (title: string) =>
  title
    .replace(LAB, "")
    .toLowerCase()
    .replace(/organisation/g, "organization")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

// The LMS marks a lab with an "L" after the code, a timetable says so in the title.
const isLab = (course: { code: string | null; title: string }) =>
  LAB.test(course.title) || /\dL$/.test(course.code ?? "");

/** The student's course that a timetable class belongs to. */
export function findCourse<T extends { code: string | null; title: string }>(
  wanted: { code: string | null; title: string },
  courses: T[]
): T | undefined {
  return (
    courses.find((c) => wanted.code && c.code === wanted.code) ??
    courses.find((c) => titleKey(c.title) === titleKey(wanted.title) && isLab(c) === isLab(wanted))
  );
}
