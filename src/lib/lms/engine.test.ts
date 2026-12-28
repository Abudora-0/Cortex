import { afterEach, describe, expect, it, vi } from "vitest";
import "../../../extension/engine.js";
import { lmsSnapshotSchema } from "./schema";
import type { LmsClient } from "./types";

const engine = globalThis.CortexEngine;

// A tiny invented LMS: one student, one result, one timetable slot.
const TABLES: Record<string, Record<string, unknown>[]> = {
  "obe.core.student": [
    {
      roll_no: "2025-XX-1",
      session_id: [3, "BS Computer Science 2025"],
      department_program_id: [5, "obe.core.department.program,5"],
      semester_sequence: 2,
      section_ids: [],
      register_ids: [900],
    },
  ],
  "obe.core.register": [
    {
      id: 900,
      semester_name: "SPRING 2026",
      subject_name: "CSC-101 Programming",
      section_id: [70, "CSC-101 Programming A"],
      teacher_name: "Dr. Sample Teacher",
      subject_credit_hour: "3.0",
    },
  ],
  "obe.section.attendance.detail": [
    { id: 1, status: "Present", attendance_id: [11, "11"] },
    { id: 2, status: "Absent", attendance_id: [12, "12"] },
    { id: 3, status: "Present", attendance_id: [13, "13"] },
  ],
  "obe.section.attendance": [
    { id: 11, section_id: [70, "A"] },
    { id: 12, section_id: [70, "A"] },
    { id: 13, section_id: [70, "A"] },
  ],
  "obe.core.result": [
    {
      id: 1,
      subject_id: [9, "CSC-101 Programming"],
      semester_name: "Fall 2025",
      rel_grade: "A",
      gp_rel: "12",
      ch_rel: 3,
      weightage: 81,
      teacher_name: "Dr. Sample Teacher",
    },
  ],
  "obe.core.section": [
    {
      id: 70,
      subject_code: "CSC-101",
      subject_title: "Programming",
      semester_id: [2, "Spring 2026"],
      section_timings_ids: [500],
    },
  ],
  "obe.core.section.timings": [
    { id: 500, section_id: [70, "A"], day: "Tuesday", period_start: 2, period_end: 3, room_name: "N-1" },
  ],
};

function fakeClient(broken: string[] = []): LmsClient {
  return {
    uid: async () => 42,
    async call(model, method, args) {
      if (broken.includes(model)) throw Object.assign(new Error("Access denied"), { code: "RPC" });
      if (model === "res.users") return [{ name: "Test Student", student_id: [1, "2025-XX-1"] }];
      if (method === "fields_get") {
        // Every requested field exists; subjects have no linked model here.
        const wanted = (args as string[][])[0] ?? [];
        return Object.fromEntries(wanted.map((name) => [name, { type: "char" }]));
      }
      return TABLES[model] ?? [];
    },
  };
}

describe("splitCode", () => {
  it("separates the course code from the title", () => {
    expect(engine.splitCode("CSC-100L Intro to ICT")).toEqual({ code: "CSC-100L", title: "Intro to ICT" });
    expect(engine.splitCode("Islamic Studies")).toEqual({ code: null, title: "Islamic Studies" });
  });
});

describe("slotTimes", () => {
  it("counts periods from 8:00 when the label has no times", () => {
    expect(engine.slotTimes(1, 1, "")).toEqual([480, 540]);
    expect(engine.slotTimes(2, 3, "2-3")).toEqual([540, 660]);
  });

  it("prefers clock times from the label and reads afternoons as PM", () => {
    expect(engine.slotTimes(7, 8, "1:30 - 3:10")).toEqual([810, 910]);
  });
});

describe("collect", () => {
  it("builds a snapshot the server accepts", async () => {
    const snapshot = await engine.collect(fakeClient());

    expect(lmsSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(snapshot.profile).toMatchObject({ roll: "2025-XX-1", department: null, semesterSeq: 2 });
    expect(snapshot.results[0]).toMatchObject({ code: "CSC-101", grade: "A", gradePoints: 4, percent: 81 });
    expect(snapshot.timetable).toEqual([
      expect.objectContaining({ dayOfWeek: 1, startMin: 540, endMin: 660, room: "N-1", periods: "2-3" }),
    ]);
    expect(snapshot.warnings).toEqual([]);
  });

  it("counts attendance for each registered course", async () => {
    const snapshot = await engine.collect(fakeClient());

    expect(snapshot.registrations).toEqual([
      {
        semesterName: "Spring 2026",
        code: "CSC-101",
        title: "Programming",
        creditHours: 3,
        teacher: "Dr. Sample Teacher",
        section: "A",
        held: 3,
        attended: 2,
      },
    ]);
  });

  it("keeps the results when the timetable cannot be read", async () => {
    const snapshot = await engine.collect(fakeClient(["obe.core.section"]));

    expect(snapshot.results).toHaveLength(1);
    expect(snapshot.timetable).toBeNull();
    expect(snapshot.warnings?.[0]).toMatch(/timetable/);
  });
});

describe("createClient", () => {
  afterEach(() => vi.unstubAllGlobals());

  const reply = (body: unknown) => ({ status: 200, json: async () => body });

  it("retries network trouble", async () => {
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("network"))
      .mockResolvedValue(reply({ result: [1] }));
    vi.stubGlobal("fetch", fetch);

    const client = engine.createClient("https://lms.test", { retryDelay: 0 });
    await expect(client.call("res.users", "read", [[1]])).resolves.toEqual([1]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not retry an expired session", async () => {
    const fetch = vi.fn().mockResolvedValue(reply({ error: { code: 100, message: "expired" } }));
    vi.stubGlobal("fetch", fetch);

    const client = engine.createClient("https://lms.test", { retryDelay: 0 });
    await expect(client.uid()).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
