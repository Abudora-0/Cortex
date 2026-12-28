import { prisma } from "@/lib/db";
import { replaceImportedClasses } from "@/lib/schedule";
import { fetchSnapshot } from "./obe-client";
import { parseTeacherName, semesterKey } from "./names";
import type { LmsClass, LmsRegistration, LmsResult, LmsSnapshot } from "./types";

export interface SyncSummary {
  semesters: number;
  courses: number;
  classes: number | null;
  warnings: string[];
}

/**
 * Save a snapshot as LMS-sourced profile, semesters, courses and classes.
 * Safe to repeat: courses match by lmsCourseId, LMS classes are replaced, and
 * anything added by hand is left alone.
 */
export async function applyLmsSnapshot(
  userId: string,
  snap: LmsSnapshot
): Promise<SyncSummary> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      lmsRoll: snap.profile.roll,
      lmsProgram: snap.profile.program,
      lmsSemesterSeq: snap.profile.semesterSeq,
      lmsDepartment: snap.profile.department,
      lmsSyncedAt: new Date(),
      ...(snap.registrations ? { lmsSection: currentSection(snap.registrations) } : {}),
    },
  });

  // Oldest semester first, so new ones are numbered in the order they happened.
  const results = [...snap.results].sort(
    (a, b) => semesterKey(a.semesterName) - semesterKey(b.semesterName) || a.order - b.order
  );
  const bySemester = new Map<string, LmsResult[]>();
  for (const r of results) {
    if (!bySemester.has(r.semesterName)) bySemester.set(r.semesterName, []);
    bySemester.get(r.semesterName)!.push(r);
  }

  const synced = new Set<string>();
  const semesterNames = new Set(bySemester.keys());
  const teacherCache = new Map<string, string>();
  const resolveTeacher = async (raw: string | null | undefined): Promise<string | null> => {
    const trimmed = raw?.trim();
    if (!trimmed) return null;
    const { name, title, department } = parseTeacherName(trimmed);
    const cacheKey = name.toLowerCase();
    const cached = teacherCache.get(cacheKey);
    if (cached) return cached;
    const found = await prisma.teacher.findFirst({ where: { userId, name }, select: { id: true } });
    const id = found?.id ?? (await prisma.teacher.create({ data: { userId, name, title, department } })).id;
    teacherCache.set(cacheKey, id);
    return id;
  };

  for (const [semesterName, semesterResults] of bySemester) {
    const semester = await findOrCreateSemester(userId, semesterName);

    for (const r of semesterResults) {
      const data = {
        title: r.title,
        code: r.code,
        creditHours: r.creditHours,
        source: "LMS",
        lmsCourseId: r.lmsCourseId,
        lmsPercent: r.percent,
        lmsGrade: r.grade,
        lmsGradePoints: r.gradePoints,
        lmsStatus: r.status,
        semesterId: semester.id,
      };
      const teacherId = await resolveTeacher(r.teacher);
      // A course first seen as a registration gets its result id here.
      const existing =
        (await prisma.course.findFirst({
          where: { lmsCourseId: r.lmsCourseId, semester: { userId } },
        })) ??
        (await prisma.course.findFirst({
          where: {
            semesterId: semester.id,
            lmsCourseId: { startsWith: REGISTRATION },
            ...(r.code ? { code: r.code } : { title: r.title }),
          },
        }));
      let id = existing?.id;
      if (existing) {
        // The LMS owns the instructor. The outline only fills a blank, so a
        // hand-edited one is never overwritten.
        await prisma.course.update({
          where: { id: existing.id },
          data: {
            ...data,
            ...(r.outline && !existing.outline ? { outline: r.outline } : {}),
            ...(teacherId ? { teacherId } : {}),
          },
        });
      } else {
        ({ id } = await prisma.course.create({
          data: { ...data, outline: r.outline ?? null, teacherId: teacherId ?? undefined },
          select: { id: true },
        }));
      }
      synced.add(id!);
    }
  }

  // Current courses have no result yet, and attendance lives on every course.
  const registrations = snap.registrations ?? [];
  const latest = Math.max(0, ...registrations.map((r) => semesterKey(r.semesterName)));
  for (const r of registrations) {
    let course = await prisma.course.findFirst({
      where: {
        ...(r.code ? { code: r.code } : { title: r.title }),
        semester: { userId, name: r.semesterName },
      },
      select: { id: true },
    });
    // Older registrations without a result were dropped or withdrawn.
    if (!course && semesterKey(r.semesterName) === latest) {
      const semester = await findOrCreateSemester(userId, r.semesterName);
      course = await prisma.course.create({
        data: {
          semesterId: semester.id,
          title: r.title,
          code: r.code,
          creditHours: r.creditHours,
          source: "LMS",
          lmsCourseId: `${REGISTRATION}${r.semesterName}:${r.code ?? r.title}`.slice(0, 200),
          teacherId: await resolveTeacher(r.teacher),
        },
        select: { id: true },
      });
    }
    if (course && semesterKey(r.semesterName) === latest) {
      synced.add(course.id);
      semesterNames.add(r.semesterName);
    }
    // No marks yet: keep whatever the student logged by hand.
    if (course && r.held > 0) {
      const data = { held: r.held, attended: Math.min(r.attended, r.held) };
      await prisma.attendanceRecord.upsert({
        where: { courseId: course.id },
        update: data,
        create: { courseId: course.id, ...data },
      });
    }
  }

  const classes = snap.timetable ? await applyTimetable(userId, snap.timetable) : null;

  return {
    semesters: semesterNames.size,
    courses: synced.size,
    classes,
    warnings: snap.warnings ?? [],
  };
}

// lmsCourseId of a course that has no result row yet.
const REGISTRATION = "reg:";

async function findOrCreateSemester(userId: string, name: string) {
  const found = await prisma.semester.findFirst({ where: { userId, name } });
  if (found) return found;
  const last = await prisma.semester.findFirst({ where: { userId }, orderBy: { order: "desc" } });
  return prisma.semester.create({ data: { userId, name, order: (last?.order ?? 0) + 1 } });
}

/** The section letter most of the newest semester's courses share. */
function currentSection(registrations: LmsRegistration[]): string | null {
  const latest = Math.max(0, ...registrations.map((r) => semesterKey(r.semesterName)));
  const letters = registrations
    .filter((r) => semesterKey(r.semesterName) === latest)
    .flatMap((r) => r.section ?? []);
  const count = (letter: string) => letters.filter((l) => l === letter).length;
  return letters.sort((a, b) => count(b) - count(a))[0] ?? null;
}

function applyTimetable(userId: string, classes: LmsClass[]): Promise<number> {
  return replaceImportedClasses(
    userId,
    "LMS",
    classes.map((c) => ({
      ...c,
      location: [c.room, `Period ${c.periods}`].filter(Boolean).join(" · "),
    }))
  );
}

export function describeSync({ courses, semesters, classes, warnings }: SyncSummary): string {
  const parts = [`Synced ${courses} courses across ${semesters} semesters`];
  if (classes) parts.push(`and ${classes} weekly classes`);
  const message = `${parts.join(" ")}.`;
  return warnings.length ? `${message} ${warnings.join(" ")}` : message;
}

/** Local path: fetch with the saved session file, then apply. */
export async function syncLmsForUser(userId: string): Promise<SyncSummary> {
  return applyLmsSnapshot(userId, await fetchSnapshot());
}
