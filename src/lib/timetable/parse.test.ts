import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { bestMatch, parseTimetable, splitCell, teacherFor } from "./parse";

const text = (x: number, y: number, value: string) => `BT 1 0 0 1 ${x} ${y} Tm (${value}) Tj T* ET`;
const cell = (x: number, width: number) => `q 1 0 0 1 ${x} 686 cm 0 0 ${width} 14 re B* Q`;

const grid = [
  text(217, 741, "5th Semester Session 2024 Morning Fall 2026"),
  text(30, 719, "Section: A"),
  ...[126, 184, 240, 298, 413].map((x, i) => text(x, 705, ["8:00", "9:00", "10:00", "11:00", "13:00"][i])),
  text(356, 705, "Break"),
  text(56, 691, "Monday"),
  // Two hours in one merged cell.
  cell(103, 115.6),
  text(140, 690, "PF\\(N1\\)"),
  // An edited cell draws the end of its label first.
  cell(218.6, 57.8),
  "BT 0 g 244 690 Td /F1 6 Tf (N2\\))Tj -12 0 Td (LA\\()Tj ET",
  // A class typed in with no cell behind it.
  text(411, 690, "SE\\(N3\\)"),
  text(76, 600, "PF"),
  text(200, 600, "Programming Fundamentals"),
  text(400, 600, "Dr. One \\(A\\); Mr. Two \\(B+C\\)"),
].join("\n");

function ascii85(bytes: Uint8Array) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 4) {
    const chunk = [0, 1, 2, 3].map((n) => bytes[i + n] ?? 0);
    let value = chunk.reduce((v, b) => v * 256 + b, 0);
    const digits = [];
    for (let n = 0; n < 5; n++, value = Math.floor(value / 85)) digits.unshift(33 + (value % 85));
    out += String.fromCharCode(...digits.slice(0, Math.min(5, bytes.length - i + 1)));
  }
  return `${out}~>`;
}

function pdf(content: string) {
  const data = ascii85(deflateSync(Buffer.from(content, "latin1")));
  return Buffer.from(
    "%PDF-1.3\n1 0 obj\n<< /Type /Page /Contents 2 0 R >>\nendobj\n" +
      `2 0 obj\n<< /Filter [ /ASCII85Decode /FlateDecode ] /Length ${data.length} >>\nstream\n${data}\nendstream\nendobj\n`,
    "latin1",
  );
}

describe("parseTimetable", () => {
  it("reads classes, merged cells and the legend", async () => {
    const [page] = await parseTimetable(pdf(grid));
    expect(page).toMatchObject({ semester: 5, group: "Session", intake: "2024", shift: "Morning" });
    expect(page.sections).toEqual([
      expect.objectContaining({
        name: "A",
        classes: [
          { code: "PF", room: "N1", day: 0, startMin: 480, endMin: 600 },
          { code: "LA", room: "N2", day: 0, startMin: 600, endMin: 660 },
          { code: "SE", room: "N3", day: 0, startMin: 780, endMin: 840 },
        ],
      }),
    ]);
    expect(page.courses.PF.title).toBe("Programming Fundamentals");
  });

  it("rejects other files", async () => {
    await expect(parseTimetable(Buffer.from("hello"))).rejects.toThrow("not a PDF");
  });
});

describe("helpers", () => {
  it("splits a cell into course and room", () => {
    expect(splitCell("FE(102)(N2)")).toEqual({ code: "FE(102)", room: "N2" });
    expect(splitCell("DAA(CBL3")).toEqual({ code: "DAA", room: "CBL3" });
  });

  it("picks the teacher for a section", () => {
    const teachers = "Dr. One (A); Mr. Two (B+C)";
    expect(teacherFor(teachers, "C")).toBe("Mr. Two");
    expect(teacherFor("Mathematics Dept (A+B)", "B")).toBe("Mathematics Dept");
  });

  it("preselects the student's semester and intake", () => {
    const page = (semester: number, intake: string) => ({
      semester, intake, group: "Session", shift: "Morning", term: "", sections: [], courses: {},
    });
    const pages = [page(3, "2025"), page(5, "2024")];
    expect(bestMatch(pages, { semester: 5, roll: "2024-CS-1", program: null })).toBe(1);
  });
});
