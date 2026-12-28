import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { timetableToIcs } from "@/lib/ics";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return new Response("Sign in first", { status: 401 });

  const events = await prisma.scheduleEvent.findMany({
    where: { userId: session.user.id },
    orderBy: [{ dayOfWeek: "asc" }, { startMin: "asc" }],
  });

  return new Response(timetableToIcs(events), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="cortex-timetable.ics"',
    },
  });
}
