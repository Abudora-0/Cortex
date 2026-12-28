"use client";

import { useState, useTransition } from "react";
import { Check, FileUp } from "lucide-react";
import { importTimetable } from "@/lib/actions";
import { bestMatch, parseTimetable, teacherFor, type Timetable } from "@/lib/timetable/parse";
import { cn, minutesToLabel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/input";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MAX_BYTES = 5 * 1024 * 1024;

const pageLabel = (p: Timetable) =>
  [
    `Semester ${p.semester}${p.group === "Session" ? "" : ` ${p.group}`}`,
    `${p.intake} intake`,
    p.shift,
  ].join(" · ");

export function TimetableImport({
  student,
}: {
  student: {
    semester: number | null;
    roll: string | null;
    program: string | null;
    section: string | null;
  };
}) {
  const [pages, setPages] = useState<Timetable[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setSection] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const page = pages[index];
  // Start on the section the LMS has for the student, if this class has it.
  const section =
    picked || (page?.sections.find((s) => s.name === student.section)?.name ?? "");
  const classes = page?.sections.find((s) => s.name === section)?.classes ?? [];
  const course = (code: string) => page.courses[code]?.title ?? code;

  async function read(file: File | undefined) {
    if (!file) return;
    setPages([]);
    setSection("");
    setStatus(null);
    try {
      if (file.size > MAX_BYTES) throw new Error("That file is too large for a timetable.");
      const found = await parseTimetable(new Uint8Array(await file.arrayBuffer()));
      if (!found.length) throw new Error("No timetable found. Upload the department timetable PDF.");
      setPages(found);
      setIndex(bestMatch(found, student));
    } catch (e) {
      setStatus({ ok: false, text: e instanceof Error ? e.message : "Could not read that file." });
    }
  }

  function save() {
    startTransition(async () => {
      try {
        const count = await importTimetable(
          classes.map((c) => ({
            title: course(c.code),
            dayOfWeek: c.day,
            startMin: c.startMin,
            endMin: c.endMin,
            location:
              [c.room, teacherFor(page.courses[c.code]?.teachers ?? "", section)]
                .filter(Boolean)
                .join(" · ") || null,
          }))
        );
        setStatus({ ok: true, text: `Added ${count} weekly classes to your schedule.` });
        setPages([]);
      } catch {
        setStatus({ ok: false, text: "Could not save the classes. Try again." });
      }
    });
  }

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-line-strong px-4 py-3 transition-colors hover:border-garnet-500 focus-within:border-garnet-500">
        <FileUp size={18} className="shrink-0 text-garnet-600" />
        <span className="text-sm text-ink">
          <span className="font-medium">Choose the timetable PDF</span>
          <span className="block text-xs text-ink-soft">
            It is read on your device. Only your section&apos;s classes are saved.
          </span>
        </span>
        <input
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(e) => {
            read(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>

      {page ? (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Class" className="sm:col-span-2">
              <Select
                value={index}
                onChange={(e) => {
                  setIndex(Number(e.target.value));
                  setSection("");
                }}
              >
                {pages.map((p, i) => (
                  <option key={pageLabel(p)} value={i}>
                    {pageLabel(p)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Your section">
              <Select value={section} onChange={(e) => setSection(e.target.value)}>
                <option value="" disabled>
                  Choose
                </option>
                {page.sections.map((s) => (
                  <option key={s.name} value={s.name}>
                    Section {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {classes.length ? (
            <>
              <ul className="max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                {classes.map((c, i) => (
                  <li key={i} className="flex gap-3 px-3 py-2 text-sm">
                    <span className="w-9 shrink-0 font-semibold text-ink-soft">{DAYS[c.day]}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-ink">{course(c.code)}</span>
                      <span className="block text-xs tabular-nums text-ink-soft">
                        {minutesToLabel(c.startMin)} to {minutesToLabel(c.endMin)}
                        {c.room ? ` · ${c.room}` : ""}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-3">
                <Button onClick={save} disabled={pending}>
                  <Check size={15} /> {pending ? "Adding" : "Add to my schedule"}
                </Button>
                <span className="text-xs text-ink-faint">
                  Replaces imported classes. Ones you typed in stay.
                </span>
              </div>
            </>
          ) : null}
        </>
      ) : null}

      {status ? (
        <p role="status" className={cn("text-sm", status.ok ? "text-pass" : "text-fail")}>
          {status.text}
        </p>
      ) : null}
    </div>
  );
}
