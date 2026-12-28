import { describe, expect, it } from "vitest";
import { findCourse } from "./course-match";

const courses = [
  { code: "CSC-200", title: "Data Structures and Algorithms" },
  { code: "CSC-200L", title: "Data Structures and Algorithms" },
  { code: "CSC-205", title: "Computer Organization & Assembly" },
];

describe("findCourse", () => {
  it("keeps lectures and labs apart", () => {
    const lab = { code: null, title: "Data Structures and Algorithms Lab" };
    expect(findCourse(lab, courses)).toBe(courses[1]);
    expect(findCourse({ code: null, title: "Data Structures and Algorithms" }, courses)).toBe(courses[0]);
  });

  it("prefers the code and tolerates spelling", () => {
    expect(findCourse({ code: "CSC-200L", title: "anything" }, courses)).toBe(courses[1]);
    const coal = { code: null, title: "Computer Organisation and Assembly" };
    expect(findCourse(coal, courses)).toBe(courses[2]);
    expect(findCourse({ code: null, title: "Physics" }, courses)).toBeUndefined();
  });
});
