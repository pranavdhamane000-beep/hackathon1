"use client";
import { useRef, useState } from "react";
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Download,
  History,
  Undo2,
  Redo2,
  Users,
  PenLine,
  X,
  ArrowRight,
  Files,
} from "lucide-react";
import { Day, sample, time, label, last, Placement } from "../../lib/day";
import { options, workload } from "../../lib/choices";
import {
  caption,
  dateToday,
  formatDatesInText,
  formatTimestamp,
  week,
  plus,
  formatSlot,
} from "../../lib/dates";
import { download } from "../../lib/export";
import type { Meta, Command } from "../../lib/workspace";
import { changed } from "../../lib/solve";
import "./controls.css";
type Act = (cmd: Command) => Promise<void>;
export function Alternate({
  day,
  id,
  start,
  select,
  disabled,
}: {
  day: Day;
  id: string;
  start: number;
  select: (p: Placement) => void;
  disabled: boolean;
}) {
  const list = options(day, id, start);
  const current = day.rows[id].placement;
  const idx = list.findIndex((p) => current && !changed(p, current));
  if (list.length <= 1 && idx >= 0) return null;
  return list.length ? (
    <label className="alt">
      Choose a replacement
      <select
        disabled={disabled}
        value={idx}
        onChange={(e) => select(list[Number(e.target.value)])}
      >
        {idx < 0 && (
          <option value={-1} disabled>
            Choose an assignment
          </option>
        )}
        {list.map((p, i) => (
          <option key={i} value={i}>
            {p.teacher} · {label(p.room)} ·{" "}
            {workload(day, p.teacher, id).minutes} min already assigned
          </option>
        ))}
      </select>
    </label>
  ) : null;
}
function Manual({ day, run }: { day: Day; run: Act }) {
  const c = day.catalog ?? sample;
  const [id, setId] = useState(c.lectures[0].id);
  const old = last(day.rows[id]);
  const [start, setStart] = useState(old.start),
    [choice, setChoice] = useState(0);
  const list = options(day, id, start).filter(
    (p) => !day.rows[id].placement || changed(old, p),
  );
  const chosen = list[choice];
  return (
    <>
      <label>
        Lecture
        <select
          aria-label="Lecture"
          value={id}
          onChange={(e) => {
            setId(e.target.value);
            setStart(last(day.rows[e.target.value]).start);
            setChoice(0);
          }}
        >
          {c.lectures.map((l) => (
            <option value={l.id} key={l.id}>
              {l.group} · {l.subject} · {time(last(day.rows[l.id]).start)}
            </option>
          ))}
        </select>
      </label>
      <p>
        {day.rows[id].placement ? "Current" : "Unresolved"} · {formatSlot(old)}
      </p>
      <label>
        Start time
        <select
          value={start}
          onChange={(e) => {
            setStart(Number(e.target.value));
            setChoice(0);
          }}
        >
          {c.starts
            .filter((s) => s >= old.start)
            .map((s) => (
              <option key={s} value={s}>
                {time(s)}
              </option>
            ))}
        </select>
      </label>
      {chosen ? (
        <>
          <label>
            Available assignments
            <select
              value={choice}
              onChange={(e) => setChoice(Number(e.target.value))}
            >
              {list.map((p, i) => (
                <option key={i} value={i}>
                  {p.teacher} · {label(p.room)} ·{" "}
                  {workload(day, p.teacher, id).minutes} min already assigned
                </option>
              ))}
            </select>
          </label>
          <p className="success">New assignment · {formatSlot(chosen)}</p>
          <button
            className="btn"
            onClick={() => run({ action: "manual", id, placement: chosen })}
          >
            {start === old.start ? "Apply assignment" : "Approve time change"}
          </button>
        </>
      ) : (
        <p role="status">
          No other eligible assignment at this time. Check another period or the
          availability table.
        </p>
      )}
    </>
  );
}
function Faculty({ day, run }: { day: Day; run: Act }) {
  const c = day.catalog ?? sample;
  const [map, setMap] = useState(c.qualifications ?? []);
  const [enabled, setEnabled] = useState(!!c.qualifications);
  const subjects = [...new Set(c.lectures.map((l) => l.subject))];
  return (
    <>
      <p>
        Daily minutes include all scheduled classes. The solver spreads total
        load and substitute minutes evenly when repairs are otherwise equivalent.
      </p>
      <label className="tick">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
        />
        Require matching subjects for substitutes
      </label>
      <p>
        {enabled
          ? "Tick subjects each teacher can cover. Original assignments stay eligible."
          : "Availability only. Check teaching suitability before applying."}
      </p>
      {c.teachers.map((t) => {
        const w = workload(day, t);
        return (
          <section key={t} className="facultyLine">
            <strong>{t}</strong>
            <small>
              {w.minutes} min total · {w.extra} substitute
            </small>
            {enabled && (
              <div>
                {subjects.map((subject) => {
                  const original = c.lectures.some(
                    (l) => l.original.teacher === t && l.subject === subject,
                  );
                  const matches = ([a, b]: string[]) =>
                    a === t && b === subject;
                  return (
                    <label className="tick" key={subject}>
                      <input
                        type="checkbox"
                        disabled={original}
                        checked={original || map.some(matches)}
                        onChange={(e) =>
                          setMap(
                            e.target.checked
                              ? [...map, [t, subject]]
                              : map.filter((pair) => !matches(pair)),
                          )
                        }
                      />
                      {subject}
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
      <button
        className="btn"
        onClick={() =>
          run({
            action: "subjects",
            selection: enabled
              ? [
                  ...map,
                  ...c.lectures.map((l) => [l.original.teacher, l.subject]),
                ]
                  .filter(
                    ([t, s], i, a) =>
                      a.findIndex(([x, y]) => x === t && y === s) === i,
                  )
                  .map(([t, s]): [string, string] => [t, s])
              : null,
          })
        }
      >
        Save faculty settings
      </button>
    </>
  );
}
export default function Controls({
  day,
  meta,
  act,
  disabled,
}: {
  day: Day;
  meta: Meta;
  act: Act;
  disabled: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [view, setView] = useState(""),
    [err, setErr] = useState(""),
    [working, setWorking] = useState(false);
  const [date, setDate] = useState(meta.date),
    [name, setName] = useState(meta.name);
  const dates = week(meta.date);
  const today = dateToday();
  const names = [...new Set(meta.sheets.map((x) => x.name))];
  function open(title: string, d = meta.date, n = meta.name) {
    setName(n);
    setDate(d);
    setErr("");
    setView(title);
    dialog.current?.showModal();
  }
  async function run(cmd: Command) {
    setWorking(true);
    setErr("");
    try {
      await act(cmd);
      dialog.current?.close();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setWorking(false);
    }
  }
  function go(d: string, n = meta.name) {
    if (!d) return;
    const index = meta.sheets.findIndex((s) => s.name === n && s.date === d);
    if (index === meta.index) return;
    if (index < 0) open("Add a date", d, n);
    else run({ action: "switch", index });
  }
  async function file(type: "csv" | "pdf") {
    setWorking(true);
    try {
      await download(day, meta.name, meta.date, type);
      dialog.current?.close();
    } catch {
      setErr("Could not generate this file. Try again.");
    } finally {
      setWorking(false);
    }
  }
  return (
    <div className="scheduleTools">
      <fieldset disabled={working || disabled}>
        <div className="toolbar">
          <select
            aria-label="Saved timetable"
            value={meta.name}
            onChange={(e) => {
              const n = e.target.value;
              go(
                meta.sheets.find((s) => s.name === n && s.date === meta.date)
                  ?.date ?? meta.sheets.find((s) => s.name === n)!.date,
                n,
              );
            }}
          >
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <button onClick={() => open("Saved timetables")}>
            <Files />
            Manage
          </button>
          <button onClick={() => open("Faculty & subjects")}>
            <Users />
            Faculty
          </button>
          <button onClick={() => open("Manual assignment")}>
            <PenLine />
            Assign
          </button>
          <button onClick={() => open("Change history")}>
            <History />
            History
          </button>
          <button disabled={!meta.undo} onClick={() => run({ action: "undo" })}>
            <Undo2 />
            Undo
          </button>
          <button disabled={!meta.redo} onClick={() => run({ action: "redo" })}>
            <Redo2 />
            Redo
          </button>
          <button onClick={() => open("Export timetable")}>
            <Download />
            Export
          </button>
        </div>
        <div className="week">
          <button
            aria-label="Previous week"
            onClick={() => go(plus(meta.date, -7))}
          >
            <ChevronLeft />
          </button>
          {dates.map((d, i) => {
            const exists = meta.sheets.some(
              (x) => x.date === d && x.name === meta.name,
            );
            const isToday = d === today;
            const classes = [exists ? "exists" : "", isToday ? "today" : ""]
              .filter(Boolean)
              .join(" ");
            return (
              <button
                key={d}
                className={classes}
                aria-pressed={meta.date === d}
                aria-current={isToday ? "date" : undefined}
                title={
                  (isToday ? "Today · " : "") +
                  (exists ? "Open " : "Add ") +
                  caption(d)
                }
                onClick={() => go(d)}
              >
                <span>
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
                </span>
                <strong>{Number(d.slice(-2))}</strong>
              </button>
            );
          })}
          <button aria-label="Next week" onClick={() => go(plus(meta.date, 7))}>
            <ChevronRight />
          </button>
          <label className="datePicker">
            <CalendarDays />
            <span>{caption(meta.date)}</span>
            <input
              aria-label="Select date"
              type="date"
              value={meta.date}
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => go(e.target.value)}
            />
          </label>
        </div>
      </fieldset>
      {err && !view && (
        <div role="alert" className="error">
          {err}
        </div>
      )}
      <dialog
        className="manage"
        ref={dialog}
        aria-label={view}
        onClose={() => {
          setView("");
          setErr("");
        }}
        onCancel={(e) => {
          if (working) e.preventDefault();
        }}
      >
        <div className="bar">
          <h2>{view}</h2>
          <button
            aria-label="Close"
            disabled={working}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <fieldset disabled={working}>
          {view === "Saved timetables" && (
            <>
              <div className="toolbar">
                <button
                  className="outline"
                  onClick={() => open("New timetable", meta.date, "")}
                >
                  <CalendarPlus />
                  New timetable
                </button>
                <button onClick={() => open("Rename timetable")}>
                  Rename current
                </button>
              </div>
              <p>
                Saved to your admin account. Select any date in the week bar to
                add or open it.
              </p>
              {meta.sheets.map((s, i) => (
                <button
                  className="sheetRow"
                  disabled={i === meta.index}
                  key={i}
                  onClick={() => run({ action: "switch", index: i })}
                >
                  {s.name} · {caption(s.date)}{" "}
                  {i === meta.index ? "(open)" : <ArrowRight />}
                </button>
              ))}
            </>
          )}
          {["Add a date", "New timetable", "Rename timetable"].includes(
            view,
          ) && (
            <>
              <label>
                Timetable name
                <input
                  maxLength={50}
                  disabled={view === "Add a date"}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              {view === "Rename timetable" ? (
                <button
                  className="btn"
                  disabled={!name.trim()}
                  onClick={() => run({ action: "rename", name })}
                >
                  Save name
                </button>
              ) : (
                <>
                  <label>
                    Date
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                    />
                  </label>
                  <p>
                    Start with the original lectures, availability and subjects
                    from {meta.name} on {caption(meta.date)}. Reports and
                    repairs stay on their original date. You can then type or
                    upload different classes.
                  </p>
                  <button
                    disabled={!date || !name.trim()}
                    className="btn"
                    onClick={() => run({ action: "copy", name, date })}
                  >
                    Copy and open
                  </button>
                </>
              )}
            </>
          )}
          {view === "Manual assignment" && <Manual day={day} run={run} />}
          {view === "Faculty & subjects" && <Faculty day={day} run={run} />}
          {view === "Change history" && (
            <>
              <p>
                {meta.name} · {caption(meta.date)}. Undo the last 20 changes on
                this date.
              </p>
              {!meta.log.length && (
                <p>No changes recorded for this date yet.</p>
              )}
              {meta.log.map((l, i) => (
                <section className="facultyLine" key={i}>
                  <strong>{l.title}</strong>
                  <small>{formatTimestamp(l.at)}</small>
                  {l.detail.map((d, j) => (
                    <p key={j}>{formatDatesInText(d)}</p>
                  ))}
                </section>
              ))}
            </>
          )}
          {view === "Export timetable" && (
            <>
              <p>
                {meta.name} · {caption(meta.date)} · All classes, including
                unresolved lectures.
              </p>
              <div className="toolbar">
                <button className="btn" onClick={() => file("pdf")}>
                  Download PDF
                </button>
                <button className="outline" onClick={() => file("csv")}>
                  Download CSV
                </button>
              </div>
            </>
          )}
          {err && (
            <p role="alert" className="error">
              {err}
            </p>
          )}
        </fieldset>
      </dialog>
    </div>
  );
}
