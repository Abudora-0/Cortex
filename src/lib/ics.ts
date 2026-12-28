import { CAMPUS_TZ, campusNow } from "@/lib/time";

export interface TimetableEvent {
  title: string;
  dayOfWeek: number; // 0 = Monday
  startMin: number;
  endMin: number;
  location: string | null;
}

const WEEKS = 18; // one semester

const pad = (n: number) => String(n).padStart(2, "0");

const escapeText = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/([;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** A weekly repeating calendar file for the timetable, starting this week. */
export function timetableToIcs(events: TimetableEvent[], now = new Date()): string {
  const today = campusNow(now).day;
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");

  const local = (daysAhead: number, min: number) => {
    // en-CA formats as yyyy-mm-dd
    const date = new Date(now.getTime() + daysAhead * 86_400_000).toLocaleDateString("en-CA", {
      timeZone: CAMPUS_TZ,
    });
    return `${date.replace(/-/g, "")}T${pad(Math.floor(min / 60))}${pad(min % 60)}00`;
  };

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cortex//Timetable//EN",
    "BEGIN:VTIMEZONE",
    `TZID:${CAMPUS_TZ}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0500",
    "TZOFFSETTO:+0500",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];

  for (const e of events) {
    const ahead = (e.dayOfWeek - today + 7) % 7;
    // Stable across LMS syncs, so importing again updates instead of duplicating.
    const uid = `${e.dayOfWeek}-${e.startMin}-${e.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid}@cortex`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${CAMPUS_TZ}:${local(ahead, e.startMin)}`,
      `DTEND;TZID=${CAMPUS_TZ}:${local(ahead, e.endMin)}`,
      `RRULE:FREQ=WEEKLY;COUNT=${WEEKS}`,
      `SUMMARY:${escapeText(e.title)}`,
      ...(e.location ? [`LOCATION:${escapeText(e.location)}`] : []),
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
