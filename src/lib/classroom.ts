import { prisma } from "@/lib/db";
import { googleClient } from "@/lib/google";
import {
  dueAt,
  matchCourse,
  statusOf,
  type ClassroomSubmission,
  type ClassroomWork,
} from "@/lib/classroom-map";

// Read only. Google lets an app turn in work only for assignments the app
// itself created, so submitting stays in Classroom.
export const CLASSROOM_SCOPES = [
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly",
];

// Off until the Google Cloud project has the Classroom API and scopes set up.
export const classroomEnabled =
  process.env.GOOGLE_CLASSROOM === "1" && !!process.env.AUTH_GOOGLE_ID;

const API = "https://classroom.googleapis.com/v1";

export function getClassroomAccount(userId: string) {
  return prisma.account.findFirst({
    where: { userId, provider: "google-classroom", scope: { contains: CLASSROOM_SCOPES[1] } },
  });
}

/** Bring the student's Classroom work into Assignments. Returns how many. */
export async function syncClassroom(userId: string): Promise<number> {
  const account = await getClassroomAccount(userId);
  if (!account) throw new Error("Connect Google Classroom first.");
  const client = googleClient(account);

  async function list<T>(path: string, field: string, params: Record<string, string> = {}) {
    const items: T[] = [];
    let pageToken: string | undefined;
    do {
      const { data } = await client.request<Record<string, unknown>>({
        url: `${API}/${path}`,
        params: { ...params, pageSize: 100, pageToken },
      });
      items.push(...((data[field] as T[] | undefined) ?? []));
      pageToken = data.nextPageToken as string | undefined;
    } while (pageToken);
    return items;
  }

  const [classes, courses, saved] = await Promise.all([
    list<{ id: string; name: string }>("courses", "courses", {
      studentId: "me",
      courseStates: "ACTIVE",
    }),
    prisma.course.findMany({
      where: { semester: { userId } },
      select: { id: true, code: true, title: true },
      orderBy: { semester: { order: "desc" } },
    }),
    prisma.assignment.findMany({
      where: { userId, source: "CLASSROOM" },
      select: { id: true, link: true },
    }),
  ]);
  // The Classroom link is unique per piece of work, so it identifies a row.
  const savedByLink = new Map(saved.map((a) => [a.link, a.id]));

  let count = 0;
  for (const room of classes) {
    const [work, submissions] = await Promise.all([
      list<ClassroomWork>(`courses/${room.id}/courseWork`, "courseWork"),
      list<ClassroomSubmission>(
        `courses/${room.id}/courseWork/-/studentSubmissions`,
        "studentSubmissions",
        { userId: "me" }
      ),
    ]);
    const mine = new Map(submissions.map((s) => [s.courseWorkId, s]));
    const courseId = matchCourse(room.name, courses)?.id ?? null;

    for (const item of work) {
      if (!item.alternateLink) continue;
      const data = {
        title: (item.title ?? "Classroom assignment").slice(0, 200),
        details: room.name.slice(0, 200),
        dueAt: dueAt(item),
        status: statusOf(mine.get(item.id)),
        link: item.alternateLink,
        courseId,
      };
      const id = savedByLink.get(item.alternateLink);
      if (id) await prisma.assignment.update({ where: { id }, data });
      else await prisma.assignment.create({ data: { ...data, userId, source: "CLASSROOM" } });
      count++;
    }
  }
  return count;
}
