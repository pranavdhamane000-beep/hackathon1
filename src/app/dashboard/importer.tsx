"use client";
import { useRef, useState } from "react";
import { Upload, Plus, Trash2, X, Download } from "lucide-react";
import type { Meta } from "../../lib/workspace";
import { Day, period } from "../../lib/day";
import { headers, parseCsv, importDay } from "../../lib/import";
import "./import.css";
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
const span = (a: number, b: number) => clock(a) + "-" + clock(b);
export default function Importer({
  day,
  disabled,
  saved,
}: {
  day: Day;
  disabled: boolean;
  saved: (d: Day & { meta: Meta }) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tables, setTables] = useState<string[][][]>([[], []]),
    [error, setError] = useState(""),
    [review, setReview] = useState<Day | null>(null),
    [busy, setBusy] = useState(false);
  function open() {
    const c = day.catalog;
    setTables(
      c
        ? [
            c.lectures.map(({ original: p, group, subject, kind }) => [
              span(p.start, p.start + (p.duration ?? 60)),
              group,
              subject,
              p.teacher,
              p.room,
              kind,
            ]),
            c.windows.map((w) => [
              w.resource,
              span(w.from, w.to),
              c.teachers.includes(w.resource)
                ? "teacher"
                : c.labs.includes(w.resource)
                  ? "lab"
                  : "classroom",
            ]),
          ]
        : [[["", "", "", "", "", "Classroom"]], []],
    );
    setReview(null);
    setError("");
    dialog.current?.showModal();
  }
  function update(i: number, rows: string[][]) {
    setTables((prev) => prev.map((t, j) => (j === i ? rows : t)));
    setError("");
  }
  function fail(e: unknown) {
    setError(e instanceof Error ? e.message : "Check the file format.");
  }
  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/day", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import",
          base: day.revision,
          rows: tables[0],
          free: tables[1],
        }),
      });
      if (!res.ok)
        throw Error(
          res.status === 409
            ? "Your timetable changed. Reload the dashboard before importing."
            : "Could not confirm import. Reload to check your timetable.",
        );
      saved((await res.json()).day);
      dialog.current?.close();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="importer">
      <button className="outline" disabled={disabled} onClick={open}>
        <Upload />
        {day.catalog ? "Edit or import timetable" : "Add your timetable"}
      </button>
      <dialog
        aria-labelledby="import-title"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <div className="bar">
          <h2 id="import-title">
            {review ? "Check your timetable" : "Set up the selected date"}
          </h2>
          <button
            aria-label="Close"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="editor">
          {review?.catalog ? (
            <>
              <p>
                Import replaces only the selected date and clears its reports
                and subject rules. You can undo this from History.
              </p>
              <h3>
                {review.catalog.lectures.length} lectures ·{" "}
                {review.catalog.windows.length} availability windows
              </h3>
              {!review.catalog.windows.length && (
                <p className="warn">
                  No free periods supplied. Replacements will be unavailable.
                </p>
              )}
              {[...review.catalog.lectures]
                .sort((a, b) => a.original.start - b.original.start)
                .map(({ id, original: p, subject, group }) => (
                  <div className="record" key={id}>
                    {period(p.start, p.duration)} · {group} · {subject} ·{" "}
                    {p.teacher} · {p.room}
                  </div>
                ))}
              {[...review.catalog.windows]
                .sort(
                  (a, b) =>
                    a.from - b.from || a.resource.localeCompare(b.resource),
                )
                .map((w, i) => (
                  <div key={i} className="record">
                    {w.resource} free · {period(w.from, w.to - w.from)}
                  </div>
                ))}
            </>
          ) : (
            <>
              <p>
                Type rows or upload a CSV for each table. Enter one day using
                24-hour times like 09:00-10:30. Uploading replaces that table’s
                draft.
              </p>
              {headers.map((fields, i) => (
                <section key={i}>
                  <h3>{i ? "Free periods" : "Lectures"}</h3>
                  <p>
                    {i
                      ? "List only confirmed availability. Use one row per free period, including substitute faculty and spare rooms."
                      : "Choose Lab for practical sessions. Keep names consistent across both tables."}
                  </p>
                  <div className="tools">
                    <label>
                      Upload CSV
                      <input
                        aria-label={i ? "Availability CSV" : "Timetable CSV"}
                        type="file"
                        accept=".csv,text/csv"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          try {
                            if (f.size > 200000)
                              throw Error("Choose a CSV under 200 KB.");
                            update(i, parseCsv(await f.text(), i));
                          } catch (e) {
                            fail(e);
                          }
                        }}
                      />
                    </label>
                    <a
                      download
                      href={i ? "/availability.csv" : "/timetable.csv"}
                    >
                      <Download />
                      CSV template
                    </a>
                  </div>
                  {tables[i].map((row, j) => (
                    <div key={j} className={"fields f" + i}>
                      {fields.map((f, k) => {
                        function change(v: string) {
                          update(
                            i,
                            tables[i].map((r, n) =>
                              n === j ? r.map((x, l) => (l === k ? v : x)) : r,
                            ),
                          );
                        }
                        return (
                          <label key={k}>
                            {f}
                            {f === "Type" ? (
                              <select
                                value={row[k].toLowerCase()}
                                onChange={(e) => change(e.target.value)}
                              >
                                <option value="">Auto</option>
                                {i === 1 && (
                                  <option value="teacher">Teacher</option>
                                )}
                                <option value="classroom">Classroom</option>
                                <option value="lab">Lab</option>
                              </select>
                            ) : (
                              <input
                                maxLength={80}
                                placeholder={
                                  (i
                                    ? ["Singh", "09:00-10:30"]
                                    : [
                                        "09:00-10:30",
                                        "TY-A",
                                        "Physics",
                                        "Rao",
                                        "201",
                                      ])[k]
                                }
                                value={row[k]}
                                onChange={(e) => change(e.target.value)}
                              />
                            )}
                          </label>
                        );
                      })}
                      <button
                        aria-label={
                          "Remove " +
                          (i ? "availability " : "lecture ") +
                          (j + 1)
                        }
                        onClick={() =>
                          update(
                            i,
                            tables[i].filter((_, n) => j !== n),
                          )
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                  <button
                    className="textLink"
                    onClick={() =>
                      update(i, [
                        ...tables[i],
                        fields.map((f) =>
                          f === "Type" ? (i ? "Teacher" : "Classroom") : "",
                        ),
                      ])
                    }
                  >
                    <Plus />
                    {i ? "Add free period" : "Add lecture"}
                  </button>
                </section>
              ))}
            </>
          )}
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <div className="tools bottom">
          {review ? (
            <>
              <button disabled={busy} onClick={() => setReview(null)}>
                Back to editing
              </button>
              <button disabled={busy} className="btn" onClick={save}>
                {busy ? "Saving…" : "Use this timetable"}
              </button>
            </>
          ) : (
            <button
              className="btn"
              onClick={() => {
                try {
                  setReview(importDay(tables[0], tables[1]));
                  setError("");
                  dialog.current?.querySelector(".editor")?.scrollTo(0, 0);
                } catch (e) {
                  fail(e);
                }
              }}
            >
              Preview timetable
            </button>
          )}
        </div>
      </dialog>
    </div>
  );
}
