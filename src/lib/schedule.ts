import { prisma } from "@/lib/db";
import { findCourse } from "@/lib/course-match";

// Where imported classes come from. Anything added by hand is "MANUAL".
export type ImportSource = "LMS" | "PDF";

export interface ImportedClass {
  code: string | null;
  title: string;
  dayOfWeek: number;
  startMin: number;
  endMin: number;
  location: string | null;
}

/**
 * Replace the imported classes with a new set, linking each to the student's
 * course of the same code or name. An empty set only clears its own source.
 */
export async function replaceImportedClasses(
  userId: string,
  source: ImportSource,
  classes: ImportedClass[]
): Promise<number> {
  const courses = await prisma.course.findMany({
    where: { semester: { userId } },
    select: { id: true, code: true, title: true },
    orderBy: { semester: { order: "desc" } },
  });
  const events = classes
    .filter((c) => c.endMin > c.startMin)
    .map((c) => ({
      userId,
      courseId: findCourse(c, courses)?.id ?? null,
      title: c.title,
      dayOfWeek: c.dayOfWeek,
      startMin: c.startMin,
      endMin: c.endMin,
      location: c.location,
      source,
    }));

  await prisma.$transaction([
    prisma.scheduleEvent.deleteMany({
      where: { userId, source: events.length ? { in: ["LMS", "PDF"] } : source },
    }),
    prisma.scheduleEvent.createMany({ data: events }),
  ]);
  return events.length;
}
