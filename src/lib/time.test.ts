import { describe, expect, it } from "vitest";
import { semesterKey } from "./lms/names";
import { timetableToIcs } from "./ics";
import { campusNow, parseCampusDate } from "./time";

// Sunday 20:30 UTC is already Monday 01:30 in Lahore.
const lateSunday = new Date("2026-03-01T20:30:00Z");

describe("campus time", () => {
  it("uses Lahore's day and hour, not the server's", () => {
    expect(campusNow(lateSunday)).toEqual({ day: 0, hour: 1, minute: 90 });
  });

  it("reads form inputs as Lahore time", () => {
    expect(parseCampusDate("2026-03-05T09:00")?.toISOString()).toBe("2026-03-05T04:00:00.000Z");
    expect(parseCampusDate("2026-03-05")?.toISOString()).toBe("2026-03-05T18:59:00.000Z");
    expect(parseCampusDate("")).toBeNull();
    expect(parseCampusDate("soon")).toBeNull();
  });
});

describe("semesterKey", () => {
  it("orders terms within a year and puts other names last", () => {
    const names = ["Orientation", "Fall 2025", "Spring 2026", "Spring 2025"];
    expect(names.sort((a, b) => semesterKey(a) - semesterKey(b))).toEqual([
      "Spring 2025",
      "Fall 2025",
      "Spring 2026",
      "Orientation",
    ]);
  });
});

describe("timetableToIcs", () => {
  it("writes a weekly event on the next matching day", () => {
    const ics = timetableToIcs(
      [{ title: "Maths, II", dayOfWeek: 1, startMin: 480, endMin: 530, location: "N-1" }],
      lateSunday
    );

    expect(ics).toContain("DTSTART;TZID=Asia/Karachi:20260303T080000\r\n");
    expect(ics).toContain("DTEND;TZID=Asia/Karachi:20260303T085000\r\n");
    expect(ics).toContain("SUMMARY:Maths\\, II\r\n");
    expect(ics).toContain("UID:1-480-maths-ii@cortex\r\n");
  });
});
