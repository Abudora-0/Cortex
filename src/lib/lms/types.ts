// The shape produced by extension/engine.js.

export interface LmsResult {
  lmsCourseId: string;
  semesterName: string;
  code: string | null;
  title: string;
  creditHours: number;
  percent: number | null;
  grade: string | null;
  gradePoints: number | null;
  status: string | null;
  order: number;
  teacher?: string | null;
  outline?: string | null;
}

export interface LmsProfile {
  roll: string;
  program: string | null;
  department: string | null;
  semesterSeq: number | null;
}

export interface LmsClass {
  code: string | null;
  title: string;
  dayOfWeek: number;
  startMin: number;
  endMin: number;
  room: string | null;
  periods: string;
}

export interface LmsRegistration {
  semesterName: string;
  code: string | null;
  title: string;
  creditHours: number;
  teacher: string | null;
  section: string | null;
  held: number;
  attended: number;
}

export interface LmsSnapshot {
  studentId: number;
  roll: string;
  name: string;
  program: string | null;
  profile: LmsProfile;
  results: LmsResult[];
  // Courses signed up for, graded or not. Missing from older bookmarklets.
  registrations?: LmsRegistration[] | null;
  // Missing from older bookmarklets; null when the LMS did not return it.
  timetable?: LmsClass[] | null;
  warnings?: string[];
}

export interface LmsClient {
  uid(): Promise<number | null>;
  call(model: string, method: string, args: unknown[], kwargs?: object): Promise<unknown>;
}

declare global {
  var CortexEngine: {
    createClient(
      base: string,
      options?: { headers?: Record<string, string>; retries?: number; retryDelay?: number }
    ): LmsClient;
    collect(client: LmsClient, onStep?: (message: string) => void): Promise<LmsSnapshot>;
    splitCode(name: string): { code: string | null; title: string };
    slotTimes(first: number, last: number, label?: string | null): [number, number];
  };
}
