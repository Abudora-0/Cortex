// Cortex users are on Lahore time, while the server may run in UTC.
export const CAMPUS_TZ = "Asia/Karachi";
const CAMPUS_OFFSET = "+05:00"; // Pakistan has no daylight saving
const OFFSET_MS = 5 * 3_600_000;

/** Reads a date or datetime-local input as campus time. */
export function parseCampusDate(value: string): Date | null {
  if (!value) return null;
  // A date without a time is due at the end of that day.
  const local = value.includes("T") ? value : `${value}T23:59`;
  const date = new Date(`${local}:00${CAMPUS_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Weekday (0 = Monday), hour and minutes since midnight on campus. */
export function campusNow(now = new Date()) {
  const shifted = new Date(now.getTime() + OFFSET_MS);
  const hour = shifted.getUTCHours();
  return {
    day: (shifted.getUTCDay() + 6) % 7,
    hour,
    minute: hour * 60 + shifted.getUTCMinutes(),
  };
}

export function campusToday(now = new Date()): string {
  return now.toLocaleDateString("en-GB", {
    timeZone: CAMPUS_TZ,
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
