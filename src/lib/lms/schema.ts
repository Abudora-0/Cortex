import { z } from "zod";
import type { LmsSnapshot } from "./types";

// Everything a client may POST to /api/lms/ingest is validated here.
const num = z.number().finite();
export const lmsSnapshotSchema = z.object({
  studentId: num.int(),
  roll: z.string().max(40),
  name: z.string().max(120),
  program: z.string().max(200).nullable(),
  profile: z.object({
    roll: z.string().max(40),
    program: z.string().max(200).nullable(),
    department: z.string().max(200).nullable(),
    semesterSeq: num.int().min(0).max(50).nullable(),
  }),
  results: z
    .array(
      z.object({
        lmsCourseId: z.string().max(40),
        semesterName: z.string().max(80),
        code: z.string().max(30).nullable(),
        title: z.string().max(200),
        creditHours: num.min(0).max(60),
        percent: num.min(0).max(1000).nullable(),
        grade: z.string().max(8).nullable(),
        gradePoints: num.min(0).max(4).nullable(),
        status: z.string().max(40).nullable(),
        order: num.int().min(0).max(10000),
        teacher: z.string().max(120).nullable().optional(),
        outline: z.string().max(6000).nullable().optional(),
      })
    )
    .max(300),
  registrations: z
    .array(
      z.object({
        semesterName: z.string().max(80),
        code: z.string().max(30).nullable(),
        title: z.string().max(200),
        creditHours: num.min(0).max(60),
        teacher: z.string().max(120).nullable(),
        section: z.string().max(8).nullable(),
        held: num.int().min(0).max(1000),
        attended: num.int().min(0).max(1000),
      })
    )
    .max(100)
    .nullable()
    .optional(),
  timetable: z
    .array(
      z.object({
        code: z.string().max(30).nullable(),
        title: z.string().max(200),
        dayOfWeek: num.int().min(0).max(6),
        startMin: num.int().min(0).max(1440),
        endMin: num.int().min(0).max(1440),
        room: z.string().max(60).nullable(),
        periods: z.string().max(10),
      })
    )
    .max(100)
    .nullable()
    .optional(),
  warnings: z.array(z.string().max(300)).max(10).optional(),
}) satisfies z.ZodType<LmsSnapshot>;
