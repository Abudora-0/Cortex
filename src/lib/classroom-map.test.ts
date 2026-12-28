import { describe, expect, it } from "vitest";
import { dueAt, matchCourse, statusOf } from "./classroom-map";

describe("classroom mapping", () => {
  it("reads the UTC due time, where zero fields are left out", () => {
    const work = { id: "1", dueDate: { year: 2026, month: 10, day: 3 }, dueTime: { minutes: 59 } };
    expect(dueAt(work)?.toISOString()).toBe("2026-10-03T00:59:00.000Z");
    expect(dueAt({ id: "2" })).toBeNull();
  });

  it("maps the submission state", () => {
    expect(statusOf(undefined)).toBe("TODO");
    expect(statusOf({ courseWorkId: "1", state: "RECLAIMED_BY_STUDENT" })).toBe("TODO");
    expect(statusOf({ courseWorkId: "1", state: "TURNED_IN" })).toBe("SUBMITTED");
    expect(statusOf({ courseWorkId: "1", state: "RETURNED", assignedGrade: 0 })).toBe("GRADED");
  });

  it("finds the course by code or name", () => {
    const courses = [
      { code: "CSC-301", title: "Operating Systems" },
      { code: null, title: "Computer Architecture" },
    ];
    expect(matchCourse("CSC 301 (Fall 26) Sec B", courses)).toBe(courses[0]);
    expect(matchCourse("Computer Architecture, 2024", courses)).toBe(courses[1]);
    expect(matchCourse("Study Group", courses)).toBeUndefined();
  });
});
