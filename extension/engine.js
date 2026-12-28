// Reads a student's data from the UET LMS (Odoo). This one file runs in the
// browser extension, the bookmarklet and the local Node sync.
(function (root) {
  "use strict";

  // The timetable stores period numbers. These turn them into clock times.
  const FIRST_PERIOD_MIN = 8 * 60;
  const PERIOD_MIN = 60;

  const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const PAGE = 200;

  class LmsError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
    }
  }

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Odoo sends false for empty values.
  const text = (value, max = 200) =>
    (typeof value === "string" || typeof value === "number") && String(value).trim()
      ? String(value).trim().slice(0, max)
      : null;

  const num = (value) => {
    const n = typeof value === "number" ? value : parseFloat(value);
    return Number.isFinite(n) ? n : null;
  };

  const within = (value, min, max) => (value != null && value >= min && value <= max ? value : null);

  // many2one values arrive as [id, label].
  const ref = (value) => (Array.isArray(value) ? value : null);

  function createClient(base, { headers = {}, retries = 2, retryDelay = 800 } = {}) {
    async function post(path, params) {
      for (let attempt = 0; ; attempt++) {
        try {
          const res = await fetch(base + path, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...headers },
            body: JSON.stringify({ jsonrpc: "2.0", method: "call", params }),
            signal: AbortSignal.timeout(30000),
          });
          // A Cloudflare check or an overloaded server answers with a web page.
          const body = await res.json().catch(() => null);
          if (!body) throw new LmsError("BAD_REPLY", `The LMS did not send data (HTTP ${res.status}).`);
          if (body.error) {
            const { data, message, code } = body.error;
            if (code === 100 || /SessionExpired/i.test(data?.name ?? "")) {
              throw new LmsError("SESSION_EXPIRED", "Your LMS session expired. Log in again.");
            }
            throw new LmsError("RPC", data?.message || message || "The LMS returned an error.");
          }
          return body.result;
        } catch (e) {
          // An answer from Odoo is final. Only network trouble is worth retrying.
          if (attempt >= retries || e.code === "RPC" || e.code === "SESSION_EXPIRED") throw e;
          await sleep(retryDelay * 2 ** attempt);
        }
      }
    }

    return {
      async uid() {
        try {
          return (await post("/web/session/get_session_info", {}))?.uid || null;
        } catch (e) {
          if (e.code === "SESSION_EXPIRED") return null;
          throw e;
        }
      },
      call: (model, method, args, kwargs = {}) =>
        post("/web/dataset/call_kw", { model, method, args, kwargs }),
    };
  }

  // Asking for a field the model lacks fails the whole read, so check first.
  async function existing(client, model, wanted) {
    try {
      const fields = await client.call(model, "fields_get", [wanted], { attributes: ["type"] });
      return wanted.filter((name) => name in fields);
    } catch (e) {
      if (e.code !== "RPC") throw e;
      return wanted;
    }
  }

  async function read(client, model, ids, wanted) {
    if (!ids.length) return [];
    return client.call(model, "read", [ids, await existing(client, model, wanted)]);
  }

  async function searchAll(client, model, domain, fields, max) {
    const rows = [];
    for (;;) {
      const page = await client.call(model, "search_read", [domain, fields], {
        limit: PAGE,
        offset: rows.length,
        order: "id",
      });
      rows.push(...page);
      if (page.length < PAGE || rows.length >= max) return rows.slice(0, max);
    }
  }

  function splitCode(name) {
    // "CSC-100L Application of Information and Communication Technologies"
    const m = name.match(/^([A-Z]{2,5}-\d+[A-Z]?)\s+(.*)$/);
    return m ? { code: m[1], title: m[2] } : { code: null, title: name };
  }

  function htmlToText(html) {
    return html
      .replace(/<\s*(br|\/p|\/li|\/div|\/tr)\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&nbsp;/gi, " ")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&amp;/gi, "&")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
  }

  async function readProfile(client, studentId, label) {
    const [row = {}] = await read(client, "obe.core.student", [studentId], [
      "roll_no",
      "session_id",
      "department_program_id",
      "semester_sequence",
    ]);
    const department = ref(row.department_program_id)?.[1];
    return {
      roll: text(row.roll_no, 40) ?? label,
      program: text(ref(row.session_id)?.[1]),
      // The LMS sometimes labels this "obe.core.department.program,5".
      department: department && !/,\d+$/.test(department) ? text(department) : null,
      semesterSeq: within(num(row.semester_sequence), 0, 50),
    };
  }

  async function readResults(client, studentId) {
    const fields = await existing(client, "obe.core.result", [
      "subject_id",
      "subject_name_for_grade_book",
      "semester_name",
      "rel_grade",
      "grade",
      "gp_rel",
      "ch_rel",
      "weightage",
      "result_uo_status_rel",
      "teacher_name",
    ]);
    return searchAll(client, "obe.core.result", [["student_id", "=", studentId]], fields, 300);
  }

  function toResult(row, order, outlines) {
    const name =
      text(row.subject_name_for_grade_book, 240) ?? text(ref(row.subject_id)?.[1], 240) ?? "Course";
    const { code, title } = splitCode(name);
    const creditHours = within(num(row.ch_rel), 0, 60) ?? 0;
    // gp_rel holds quality points: grade points times credit hours.
    const quality = num(row.gp_rel);
    const gradePoints =
      quality != null && creditHours > 0 ? Math.round((quality / creditHours) * 100) / 100 : null;
    return {
      lmsCourseId: String(row.id),
      semesterName: text(row.semester_name, 80) ?? "Unknown semester",
      code,
      title: title.slice(0, 200),
      creditHours,
      percent: within(num(row.weightage), 0, 1000),
      grade: text(row.rel_grade, 8) ?? text(row.grade, 8),
      gradePoints: within(gradePoints, 0, 4),
      status: text(row.result_uo_status_rel, 40),
      order,
      teacher: text(row.teacher_name, 120),
      outline: outlines.get(ref(row.subject_id)?.[0]) ?? null,
    };
  }

  // Every course the student registered for, including this semester's, which
  // has no result row yet.
  async function readRegistrations(client, studentId) {
    const [student] = await client.call("obe.core.student", "read", [[studentId], ["register_ids"]]);
    return read(client, "obe.core.register", student?.register_ids ?? [], [
      "semester_name",
      "subject_name",
      "section_id",
      "teacher_name",
      "subject_credit_hour",
    ]);
  }

  // Classes held and attended so far, for each section.
  async function readAttendance(client, studentId) {
    const marks = await searchAll(
      client,
      "obe.section.attendance.detail",
      [["student_id", "=", studentId]],
      ["status", "attendance_id"],
      5000,
    );
    const classIds = [...new Set(marks.map((m) => ref(m.attendance_id)?.[0]).filter(Boolean))];
    const classes = await read(client, "obe.section.attendance", classIds, ["section_id"]);
    const sectionOf = new Map(classes.map((c) => [c.id, ref(c.section_id)?.[0]]));

    const totals = new Map();
    for (const mark of marks) {
      const section = sectionOf.get(ref(mark.attendance_id)?.[0]);
      if (!section) continue;
      const total = totals.get(section) ?? { held: 0, attended: 0 };
      total.held += 1;
      if (/^present/i.test(mark.status)) total.attended += 1;
      totals.set(section, total);
    }
    return totals;
  }

  function toRegistration(row, attendance) {
    const { code, title } = splitCode(text(row.subject_name, 240) ?? "Course");
    const [sectionId, label] = ref(row.section_id) ?? [];
    const total = attendance.get(sectionId);
    return {
      // "FALL 2026" here, "Fall 2026" in results.
      semesterName: (text(row.semester_name, 80) ?? "Unknown semester")
        .toLowerCase()
        .replace(/\b[a-z]/g, (c) => c.toUpperCase()),
      code,
      title: title.slice(0, 200),
      creditHours: within(num(row.subject_credit_hour), 0, 60) ?? 0,
      teacher: text(row.teacher_name, 120),
      section: String(label ?? "").match(/\s([A-Z])$/)?.[1] ?? null,
      held: total?.held ?? 0,
      attended: total?.attended ?? 0,
    };
  }

  // Week by week topics when the subject has them, else its description.
  async function readOutlines(client, subjectIds) {
    const outlines = new Map();
    if (!subjectIds.length) return outlines;
    const relation = await client.call("obe.core.result", "fields_get", [["subject_id"]], {
      attributes: ["relation"],
    });
    const model = relation?.subject_id?.relation;
    if (!model) return outlines;

    const fields = await client.call(model, "fields_get", [], { attributes: ["type", "relation"] });
    const names = Object.keys(fields);
    const content = names.find((n) => fields[n].type === "one2many" && /content/i.test(n));
    const description = names.find(
      (n) =>
        ["text", "html", "char"].includes(fields[n].type) &&
        /description|outline|syllabus/i.test(n),
    );
    const subjects = await client.call(model, "read", [
      subjectIds,
      [content, description].filter(Boolean),
    ]);

    let topics = [];
    if (content) {
      const ids = subjects.flatMap((s) => s[content] || []).slice(0, 800);
      topics = await read(client, fields[content].relation, ids, ["week", "topics", "subject_id"]);
      const week = (t) => parseInt(t.week, 10) || 9999;
      topics.sort((a, b) => week(a) - week(b) || a.id - b.id);
    }

    for (const subject of subjects) {
      let outline = topics
        .filter((t) => ref(t.subject_id)?.[0] === subject.id)
        .map((t) => (typeof t.topics === "string" ? t.topics.replace(/\s+/g, " ").trim() : ""))
        .filter(Boolean)
        .join("\n");
      if (!outline && typeof subject[description] === "string") {
        outline = htmlToText(subject[description]);
      }
      if (outline) outlines.set(subject.id, outline.slice(0, 6000));
    }
    return outlines;
  }

  function slotTimes(first, last, label) {
    // Prefer real times when the LMS writes them in the label.
    const clock = [...String(label || "").matchAll(/(\d{1,2}):(\d{2})/g)].map(
      ([, h, m]) => (Number(h) < 7 ? Number(h) + 12 : Number(h)) * 60 + Number(m),
    );
    if (clock.length >= 2 && clock[1] > clock[0]) return [clock[0], clock[1]];
    const start = FIRST_PERIOD_MIN + (first - 1) * PERIOD_MIN;
    return [start, start + (last - first + 1) * PERIOD_MIN];
  }

  async function readTimetable(client, studentId, registered) {
    const [student] = await client.call("obe.core.student", "read", [[studentId], ["section_ids"]]);
    // Some accounts list their sections only on the registrations.
    const ids = [...new Set([...(student?.section_ids ?? []), ...registered])];
    let sections = await read(client, "obe.core.section", ids, [
      "name",
      "subject_id",
      "subject_code",
      "subject_title",
      "semester_id",
      "section_timings_ids",
    ]);
    // Only the newest semester, in case the LMS keeps older sections around.
    const semester = (s) => ref(s.semester_id)?.[0] ?? 0;
    const latest = Math.max(0, ...sections.map(semester));
    sections = sections.filter((s) => semester(s) === latest);

    const slots = await read(
      client,
      "obe.core.section.timings",
      sections.flatMap((s) => s.section_timings_ids || []),
      ["section_id", "day_number", "day", "period_start", "period_end", "periods", "room_name"],
    );
    const byId = new Map(sections.map((s) => [s.id, s]));

    return slots
      .flatMap((slot) => {
        const section = byId.get(ref(slot.section_id)?.[0]);
        const named = DAYS.indexOf(String(slot.day).toLowerCase());
        const day = named >= 0 ? named : within(num(slot.day_number), 0, 6);
        const first = within(num(slot.period_start), 1, 18);
        if (!section || day == null || first == null) return [];
        const last = Math.max(first, within(num(slot.period_end), 1, 18) ?? first);
        const [startMin, endMin] = slotTimes(first, last, slot.periods);
        const name = splitCode(
          text(section.subject_title) ??
            text(ref(section.subject_id)?.[1]) ??
            text(section.name) ??
            "Class",
        );
        return [
          {
            code: text(section.subject_code, 30) ?? name.code,
            title: name.title.slice(0, 200),
            dayOfWeek: day,
            startMin,
            endMin: Math.min(endMin, 24 * 60),
            room: text(slot.room_name, 60),
            periods: first === last ? `${first}` : `${first}-${last}`,
          },
        ];
      })
      .slice(0, 100);
  }

  async function collect(client, onStep = () => {}) {
    const uid = await client.uid();
    if (!uid) throw new LmsError("LOGIN_REQUIRED", "Log in to the LMS first.");

    onStep("Finding your student record");
    const [user] = await client.call(
      "res.users",
      "search_read",
      [[["id", "=", uid]], ["name", "student_id"]],
      { limit: 1 },
    );
    const student = ref(user?.student_id);
    if (!student) throw new LmsError("NO_STUDENT", "No student is linked to this LMS account.");
    const [studentId, label] = student;

    // Extras may fail without losing the results.
    const warnings = [];
    const optional = async (what, task, fallback) => {
      try {
        return await task();
      } catch (e) {
        if (e.code === "SESSION_EXPIRED") throw e;
        warnings.push(`Could not read ${what}: ${e.message}`.slice(0, 300));
        return fallback;
      }
    };

    const profile = await optional("your profile", () => readProfile(client, studentId, label), {
      roll: String(label).slice(0, 40),
      program: null,
      department: null,
      semesterSeq: null,
    });
    onStep("Reading your results");
    const rows = await readResults(client, studentId);
    onStep("Reading course outlines");
    const subjectIds = [...new Set(rows.map((r) => ref(r.subject_id)?.[0]).filter(Boolean))];
    const outlines = await optional(
      "course outlines",
      () => readOutlines(client, subjectIds),
      new Map(),
    );
    onStep("Reading your courses and attendance");
    const registered = await optional(
      "your current courses",
      () => readRegistrations(client, studentId),
      null,
    );
    const attendance = await optional(
      "attendance",
      () => readAttendance(client, studentId),
      new Map(),
    );
    onStep("Reading your timetable");
    // null means "not read", so the saved timetable is left alone.
    const sectionIds = (registered ?? []).map((r) => ref(r.section_id)?.[0]).filter(Boolean);
    const timetable = await optional(
      "your timetable",
      () => readTimetable(client, studentId, sectionIds),
      null,
    );

    return {
      studentId,
      roll: profile.roll,
      name: text(user.name, 120) ?? profile.roll,
      program: profile.program,
      profile,
      results: rows.map((row, i) => toResult(row, i, outlines)),
      registrations: registered?.slice(0, 100).map((r) => toRegistration(r, attendance)) ?? null,
      timetable,
      warnings,
    };
  }

  // A small status box on the LMS page.
  function banner() {
    const box = document.createElement("div");
    box.setAttribute("role", "status");
    box.style.cssText =
      "position:fixed;left:12px;right:12px;bottom:12px;margin:auto;max-width:420px;z-index:2147483647;" +
      "padding:14px 16px;border-radius:12px;background:#1c1917;color:#faf7f2;" +
      "font:500 14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)";
    document.body.appendChild(box);
    return (message) => {
      box.textContent = `Cortex: ${message}`;
    };
  }

  // Entry point for the bookmarklet, which runs on the LMS page itself.
  async function bookmarklet(app, token) {
    const say = banner();
    try {
      const snapshot = await collect(createClient(location.origin), say);
      say("Saving to Cortex");
      const res = await fetch(`${app}/api/lms/ingest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, snapshot }),
      });
      const out = await res.json();
      say(out.ok ? out.message : out.error);
    } catch (e) {
      say(e.message);
    }
  }

  root.CortexEngine = { createClient, collect, banner, bookmarklet, splitCode, slotTimes };
})(globalThis);
