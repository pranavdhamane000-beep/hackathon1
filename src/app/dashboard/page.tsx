"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Copy,
  Info,
  LoaderCircle,
  MapPin,
  Megaphone,
  RotateCcw,
  SendHorizontal,
  Sparkles,
  UserRound,
  TriangleAlert,
} from "lucide-react";
import Brand from "../brand";
import { examples } from "../demo";
import {
  Day,
  Block,
  Placement,
  lectures,
  last,
  time,
  label,
  period,
  windows,
} from "../../lib/day";
import { preview, Preview, changed } from "../../lib/solve";
import type { Interpretation } from "../../lib/interpret";
import "./workspace.css";

const describe = (p: Placement) =>
  period(p.start) + " · " + p.teacher + " · " + label(p.room);
const restriction = (b: Block) =>
  label(b.resource) + " · " + time(b.from) + " – " + time(b.to);
const post = (data: unknown) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(data),
});
function Notice({ text }: { text: string }) {
  const [message, setMessage] = useState("Copy notice");
  return (
    <div className="notice">
      <p>{text}</p>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setMessage("Copied");
          } catch {
            setMessage("Select the text above to copy");
          }
          setTimeout(() => setMessage("Copy notice"), 2200);
        }}
      >
        {message === "Copied" ? <Check /> : <Copy />}
        {message}
      </button>
    </div>
  );
}
function Schedule({ day, proposal }: { day: Day; proposal: Preview | null }) {
  const [filter, setFilter] = useState("All classes");
  const rows = lectures
    .filter((l) => l.group === filter || filter === "All classes")
    .sort((a, b) => last(day.rows[a.id]).start - last(day.rows[b.id]).start);
  const blocked = lectures.filter((l) => !day.rows[l.id].placement).length;
  return (
    <div className="schedule">
      <div className="board">
        <div className="bar">
          <h2>
            <CalendarDays />
            Timetable
          </h2>
          <select
            aria-label="Filter timetable by class"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {["All classes", "SY-A", "SY-B"].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
        <div className="tableHead">
          <span>Time</span>
          <span>Class & subject</span>
          <span>Teacher</span>
          <span>Room</span>
        </div>
        {rows.map((l) => {
          const entry = day.rows[l.id],
            p = last(entry),
            affected = proposal?.affected.includes(l.id),
            updated = changed(l.original, p),
            failed = entry.placement === null;
          return (
            <div
              key={l.id}
              className={
                "row " +
                (affected
                  ? "affected"
                  : failed
                    ? "failed"
                    : updated
                      ? "updated"
                      : "")
              }
            >
              <div className="when">
                <strong>{time(p.start)}</strong>
                <small>{time(p.start + 60)}</small>
              </div>
              <div className="subject">
                <strong>{l.subject}</strong>
                <span className={l.group === "SY-A" ? "team a" : "team"}>
                  {l.group}
                </span>
              </div>
              <span
                className={
                  "teacher " + (l.original.teacher !== p.teacher ? "diff" : "")
                }
              >
                <UserRound />
                {failed ? "Unassigned" : p.teacher}
              </span>
              <span
                className={"room " + (l.original.room !== p.room ? "diff" : "")}
              >
                <MapPin />
                {failed ? "Pending" : label(p.room)}
              </span>
              {(affected || updated || failed) && (
                <div className="lineStatus">
                  {failed ? (
                    <>
                      <TriangleAlert /> Unresolved · {entry.reason}
                    </>
                  ) : affected ? (
                    <>
                      <Info /> Affected · review pending
                    </>
                  ) : (
                    <>
                      <Check /> Updated · Previously {describe(l.original)}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div className="tableFoot">
          {blocked ? (
            <span className="warn">
              <TriangleAlert />
              {blocked} unresolved
            </span>
          ) : (
            <span>
              <CheckCircle2 />
              No clashes
            </span>
          )}
          <small>{rows.length} lectures shown</small>
        </div>
      </div>
      {day.blocks.length > 0 && (
        <section className="board restrictions">
          <h3>Reported disruptions</h3>
          {day.blocks.map((b) => (
            <p key={restriction(b)}>{restriction(b)}</p>
          ))}
        </section>
      )}
      <details className="board availability">
        <summary>
          <Clock3 />
          Resource availability
          <ChevronDown />
        </summary>
        <p>
          Free periods in the original timetable. New reports and applied
          changes are checked before each repair.
        </p>
        {windows.map((w) => (
          <div key={w.resource}>
            <span>{label(w.resource)}</span>
            {time(w.from)} – {time(w.to)}
          </div>
        ))}
      </details>
    </div>
  );
}
function Review({
  day,
  r,
  limited,
  onApply,
  onKeep,
  onDiscard,
  busy,
}: {
  day: Day;
  r: Preview;
  limited: boolean;
  onApply: () => void;
  onKeep: () => void;
  onDiscard: () => void;
  busy: boolean;
}) {
  const move = r.moves.length > 0;
  return (
    <section className="proposal">
      <h2>
        <Sparkles />
        Review proposal
      </h2>
      <p className="caption">
        {limited
          ? "Limited mode · Rule-based interpretation"
          : "AI interpretation"}
        <br />
        Unavailable
      </p>
      {r.add.map((b) => (
        <strong key={restriction(b)}>{restriction(b)}</strong>
      ))}
      {!r.affected.length && (
        <p>No lectures affected. Save this restriction for future checks.</p>
      )}
      {lectures
        .filter((l) => r.affected.includes(l.id))
        .map((l) => {
          const before = last(day.rows[l.id]),
            after = r.next.rows[l.id].placement;
          return (
            <div className="change" key={l.id}>
              <h3>
                {l.group} · {l.subject}
              </h3>
              {r.invalidated.includes(l.id) && (
                <p className="warn">An earlier repair is no longer valid.</p>
              )}
              <p className="before">{describe(before)}</p>
              <strong className={after ? "new" : "warn"}>
                {after ? (
                  <>
                    <ArrowRight />
                    {describe(after)}
                  </>
                ) : (
                  <>
                    <TriangleAlert />
                    Unresolved
                  </>
                )}
              </strong>
              <p>{r.reasons[l.id]}</p>
              {after && after.teacher !== before.teacher && (
                <p>
                  Confirm {after.teacher} can teach {l.subject} before applying.
                </p>
              )}
            </div>
          );
        })}
      <button disabled={busy} className="btn" onClick={onApply}>
        {busy
          ? "Saving…"
          : move
            ? "Approve move and apply"
            : !r.affected.length
              ? "Save restriction"
              : "Apply changes"}
        <Check />
      </button>
      {move && (
        <button disabled={busy} className="outline" onClick={onKeep}>
          Keep original times
        </button>
      )}
      <button className="discard" disabled={busy} onClick={onDiscard}>
        Discard
      </button>
    </section>
  );
}
export default function Dashboard() {
  const [day, setDay] = useState<Day | null>(null),
    [text, setText] = useState(""),
    [draft, setDraft] = useState<Preview | null>(null);
  const [busy, setBusy] = useState("load"),
    [error, setError] = useState(""),
    [offline, setOffline] = useState(false),
    [info, setInfo] = useState(""),
    [limited, setLimited] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const job = useRef(0),
    dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    panel = useRef<HTMLElement>(null);
  function focusPanel() {
    requestAnimationFrame(() => {
      panel.current?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "nearest" });
    });
  }
  async function load(message = "") {
    const key = ++job.current;
    setBusy("load");
    setError("");
    setDraft(null);
    setNotes({});
    setInfo("");
    try {
      const res = await fetch("/api/day", { cache: "no-store" });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (key !== job.current) return;
      setDay(data);
      setOffline(false);
      setInfo(message);
    } catch {
      if (key === job.current) {
        setOffline(true);
        setError(
          "Could not load your timetable. Check the connection and retry.",
        );
      }
    } finally {
      if (key === job.current) setBusy("");
    }
  }
  useEffect(() => {
    const cancel = () => {
      job.current++;
    };
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const sample = new URLSearchParams(window.location.search).get("sample");
      if (sample && examples[Number(sample)])
        setText(examples[Number(sample)].text);
      void load();
    });
    return () => {
      active = false;
      cancel();
    };
  }, []);
  function edit(value: string) {
    if (busy === "save" || offline) return;
    job.current++;
    setBusy("");
    setText(value);
    setDraft(null);
    setError("");
    setInfo("");
  }
  async function review() {
    if (!day || busy || !text.trim()) return;
    const key = ++job.current;
    setBusy("review");
    setError("");
    setInfo("");
    try {
      const response = await fetch("/api/interpret", post({ text }));
      if (!response.ok) throw Error();
      const result: Interpretation = await response.json();
      if (key !== job.current) return;
      setLimited(result.source === "limited");
      if (result.kind === "clarify") {
        setError(result.question);
        input.current?.focus();
        return;
      }
      const r = preview(day, result.blocks, "later");
      if (r.duplicate) {
        setInfo("This restriction is already in your timetable.");
        return;
      }
      setDraft(r);
      focusPanel();
    } catch {
      if (key === job.current)
        setError("Could not review the report. Try again.");
    } finally {
      if (key === job.current) setBusy("");
    }
  }
  async function save(reset = false) {
    if (!day || busy === "save" || (!reset && !draft)) return;
    const key = ++job.current;
    setBusy("save");
    setError("");
    setInfo("");
    try {
      const res = await fetch(
        "/api/day",
        post(
          reset
            ? { action: "reset", base: day.revision }
            : {
                action: "apply",
                proposal: draft,
                approveMoves: !!draft?.moves.length,
              },
        ),
      );
      if (res.status === 409) {
        await load(
          "The schedule changed in another tab. Review your report again.",
        );
        return;
      }
      if (!res.ok) throw Error();
      const data = await res.json();
      if (key !== job.current) return;
      setDay(data.day);
      setNotes(data.notices);
      setText("");
      setDraft(null);
      setInfo(
        reset
          ? "Timetable reset."
          : draft?.affected.some((id) => !draft.next.rows[id].placement)
            ? "Saved with unresolved lectures. See the timetable for details."
            : "Changes saved.",
      );
      focusPanel();
    } catch {
      setError(
        "Save could not be confirmed. Reload the latest timetable before continuing.",
      );
      setOffline(true);
      setDraft(null);
      setNotes({});
    } finally {
      if (key === job.current) setBusy("");
    }
  }
  return (
    <div className="work">
      <header>
        <div className="nav shell">
          <Brand />
          <span>Coordinator dashboard</span>
          <button
            className="reset"
            disabled={!day || busy === "save" || offline}
            onClick={() => dialog.current?.showModal()}
          >
            <RotateCcw />
            Reset demo
          </button>
        </div>
      </header>
      <main className="shell">
        <div className="dayTitle">
          <div>
            <h1>Today’s classes</h1>
            <p>
              Sample timetable <span>·</span> 10 AM – 1 PM
            </p>
          </div>
          <div className="campusCrop" />
        </div>
        {offline && (
          <div role="alert" className="error">
            {error}{" "}
            <button className="textLink" onClick={() => load()}>
              Reload timetable
            </button>
          </div>
        )}
        {!day && !offline && (
          <p className="loading" role="status">
            <LoaderCircle />
            Opening your timetable…
          </p>
        )}
        {day && (
          <div className="workspace">
            <Schedule day={day} proposal={draft} />
            <aside ref={panel} tabIndex={-1}>
              <div className="board tool">
                {draft ? (
                  <Review
                    day={day}
                    r={draft}
                    limited={limited}
                    busy={!!busy}
                    onApply={() => save()}
                    onKeep={() => {
                      setDraft(preview(day, draft.add, "same"));
                      focusPanel();
                    }}
                    onDiscard={() => {
                      edit("");
                      requestAnimationFrame(() => input.current?.focus());
                    }}
                  />
                ) : (
                  <>
                    <h2>
                      <Sparkles />
                      Report a disruption
                    </h2>
                    <p>
                      Tell us which teacher or room is unavailable and when.
                    </p>
                    {info && (
                      <div role="status" className="success">
                        {info}
                      </div>
                    )}
                    {Object.entries(notes).length > 0 && (
                      <section className="notices">
                        <h3>
                          <Megaphone />
                          Student notices
                        </h3>
                        {Object.entries(notes).map(([key, v]) => (
                          <Notice text={v} key={key + v} />
                        ))}
                      </section>
                    )}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        review();
                      }}
                    >
                      <label htmlFor="report">What changed?</label>
                      <textarea
                        id="report"
                        ref={input}
                        value={text}
                        maxLength={500}
                        rows={3}
                        placeholder="e.g. Patil sir is on leave after 11"
                        disabled={offline || busy === "save" || busy === "load"}
                        onChange={(e) => edit(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
                            review();
                        }}
                      />
                      {error && !offline && (
                        <div role="alert" className="error">
                          {error}
                        </div>
                      )}
                      <button
                        className="btn"
                        disabled={offline || !!busy || !text.trim()}
                      >
                        {busy === "review"
                          ? "Checking timetable…"
                          : "Review changes"}
                        <SendHorizontal />
                      </button>
                    </form>
                    <div className="presets">
                      <strong>Try an example</strong>
                      {examples.map(({ text: value, icon: Icon }) => (
                        <button
                          key={value}
                          disabled={
                            offline || busy === "save" || busy === "load"
                          }
                          onClick={() => {
                            edit(value);
                            input.current?.focus();
                          }}
                        >
                          <Icon />
                          {value}
                          <ArrowRight />
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <p className="hint">
                <Info />
                Changes are saved only after you approve them.
              </p>
            </aside>
          </div>
        )}
      </main>
      <dialog ref={dialog} aria-labelledby="reset-title">
        <h2 id="reset-title">Reset this timetable?</h2>
        <p>
          This restores the four sample lectures and clears this session’s
          reports and notices.
        </p>
        <form method="dialog">
          <button className="outline">Cancel</button>
          <button className="btn" onClick={() => save(true)}>
            Reset timetable
          </button>
        </form>
      </dialog>
    </div>
  );
}
