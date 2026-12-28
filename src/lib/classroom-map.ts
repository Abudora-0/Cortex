// Turns Google Classroom data into Cortex assignments.

export interface ClassroomWork {
  id: string;
  title?: string;
  alternateLink?: string;
  dueDate?: { year: number; month: number; day: number };
  // UTC. Google leaves out fields that are zero.
  dueTime?: { hours?: number; minutes?: number };
}

export interface ClassroomSubmission {
  courseWorkId: string;
  state?: string;
  assignedGrade?: number;
}

export function dueAt({ dueDate, dueTime }: ClassroomWork): Date | null {
  if (!dueDate) return null;
  const { year, month, day } = dueDate;
  return new Date(Date.UTC(year, month - 1, day, dueTime?.hours ?? 0, dueTime?.minutes ?? 0));
}

export function statusOf(submission: ClassroomSubmission | undefined): "TODO" | "SUBMITTED" | "GRADED" {
  if (submission?.state === "RETURNED" && submission.assignedGrade != null) return "GRADED";
  if (submission?.state === "TURNED_IN" || submission?.state === "RETURNED") return "SUBMITTED";
  return "TODO";
}

const key = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

/** The Cortex course a Classroom class is for, judged by code or name. */
export function matchCourse<T extends { code: string | null; title: string }>(
  className: string,
  courses: T[]
): T | undefined {
  const name = key(className);
  // Longest code first, so "CSC-200L" is not read as "CSC-200".
  const [byCode] = courses
    .filter((c) => c.code && name.includes(key(c.code)))
    .sort((x, y) => y.code!.length - x.code!.length);
  return byCode ?? courses.find((c) => name.includes(key(c.title)));
}
