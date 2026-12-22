"use client";
import { useEffect, useState, useCallback } from "react";
import { CalendarDays, RefreshCw, MapPin, UserRound } from "lucide-react";
import { caption, dateToday } from "../../lib/dates";
import Brand from "../brand";
import Logout from "../logout";
import "../dashboard/workspace.css";
import "./student.css";
type Schedule = {
  name: string;
  date: string;
  lectures: {
    time: string;
    subject: string;
    teacher: string | null;
    room: string | null;
    updated: boolean;
  }[];
};
type Data = {
  name: string;
  group: string | null;
  classes: string[];
  schedules: Schedule[];
};
export default function Student() {
  const [data, setData] = useState<Data | null>(null),
    [date, setDate] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const load = useCallback(async (group?: string) => {
    setBusy(true);
    try {
      if (group) {
        const r = await fetch("/api/schedule", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "choose", group }),
        });
        if (!r.ok) throw Error();
      }
      const r = await fetch("/api/schedule", { cache: "no-store" });
      if (r.status === 403) {
        location.replace("/login");
        return;
      }
      if (!r.ok) throw Error();
      const next: Data = await r.json();
      setData(next);
      setError("");
      const dates = next.schedules.map((s) => s.date);
      setDate((d) =>
        dates.includes(d)
          ? d
          : (dates.find((d) => d >= dateToday()) ?? dates.at(-1) ?? ""),
      );
    } catch {
      setError("Could not update your timetable. Please refresh.");
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    const init = setTimeout(() => load(), 0);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60000);
    return () => {
      clearTimeout(init);
      clearInterval(timer);
    };
  }, [load]);
  return (
    <div className="work student">
      <header>
        <div className="nav shell">
          <Brand />
          <span>Student timetable</span>
          <Logout />
        </div>
      </header>
      <main className="shell">
        <div className="dayTitle">
          <div>
            <h1>My classes</h1>
            <p>
              {data?.name}
              {data?.group ? " · " + data.group : ""}
            </p>
          </div>
          <div className="campusCrop" />
        </div>
        <div className="board">
          <div className="bar">
            <h2>
              <CalendarDays />
              Schedule
            </h2>
            {data && data.classes.length > 0 && (
              <select
                aria-label="Choose your class"
                disabled={busy}
                value={data.group ?? ""}
                onChange={(e) => load(e.target.value)}
              >
                <option value="" disabled>
                  Choose your class
                </option>
                {data.classes.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            )}
            {date && (
              <select
                aria-label="Schedule date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              >
                {[...new Set(data?.schedules.map((s) => s.date))].map((d) => (
                  <option key={d} value={d}>
                    {caption(d)}
                  </option>
                ))}
              </select>
            )}
            <button disabled={busy} onClick={() => load()}>
              <RefreshCw />
              Refresh
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {!data && !error && <p className="empty">Loading your timetable…</p>}
          {data && !data.schedules.length && (
            <p className="empty">
              {!data.classes.length
                ? "No timetable has been published yet. Check back after your college publishes its first schedule."
                : "Choose your class above to see its published timetable."}
            </p>
          )}
          {data?.schedules
            .filter((s) => s.date === date)
            .map((s) => (
              <section key={s.name}>
                <h3>
                  {s.name} · {caption(s.date)}
                </h3>
                {s.lectures.map((l, i) => (
                  <div
                    className={"studentRow " + (l.updated ? "updated" : "")}
                    key={i}
                  >
                    <strong>{l.time}</strong>
                    <div>
                      <strong>{l.subject}</strong>
                      {l.updated && <small>Updated</small>}
                    </div>
                    {l.teacher ? (
                      <>
                        <span>
                          <UserRound />
                          {l.teacher}
                        </span>
                        <span>
                          <MapPin />
                          {l.room}
                        </span>
                      </>
                    ) : (
                      <span className="warn">Awaiting assignment</span>
                    )}
                  </div>
                ))}
              </section>
            ))}
        </div>
      </main>
    </div>
  );
}
