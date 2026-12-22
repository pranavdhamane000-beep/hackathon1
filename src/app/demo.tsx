"use client";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  UserRoundX,
  MonitorOff,
  DoorClosed,
} from "lucide-react";
import { initialDay, last, label, period, lectures, Block } from "../lib/day";
import { preview } from "../lib/solve";
export const examples = [
  {
    title: "Teacher absence",
    icon: UserRoundX,
    text: "Patil sir is on leave after 11",
    resource: "Patil",
    from: 660,
  },
  {
    title: "Lab outage",
    icon: MonitorOff,
    text: "Lab 2 PCs are down today",
    resource: "Lab 2",
    from: 600,
  },
  {
    title: "Room change",
    icon: DoorClosed,
    text: "Room 301 is closed today",
    resource: "301",
    from: 600,
  },
] as const;
export default function Demo() {
  const [index, pick] = useState(0);
  const example = examples[index],
    day = initialDay();
  const block: Block = {
    resource: example.resource,
    from: example.from,
    to: 780,
  };
  const r = preview(day, [block], "later"),
    id = r.affected[0],
    l = lectures.find((row) => row.id === id)!,
    p = last(r.next.rows[id]);
  return (
    <div className="demobox">
      <div className="choices">
        {examples.map(({ title, icon: Icon }, i) => (
          <button
            key={title}
            aria-pressed={index === i}
            onClick={() => pick(i)}
          >
            <Icon size={21} />
            {title}
          </button>
        ))}
      </div>
      <div className="sample" aria-live="polite">
        <p>“{example.text}”</p>
        <div className="compare">
          {[l.original, p].map((s, i) => (
            <div key={i}>
              <small>{i ? "Proposed change" : "Original lecture"}</small>
              <strong>
                {l.group} · {l.subject}
              </strong>
              <span>{period(s.start)}</span>
              <span>
                {s.teacher} · {label(s.room)}
              </span>
            </div>
          ))}
          <ArrowRight />
        </div>
        <div className="sampleBottom">
          <span>
            <CheckCircle2 size={19} />{" "}
            {r.moves.length
              ? "Time change needs approval"
              : "Original time preserved"}
          </span>
          <Link className="textLink" href={"/dashboard?sample=" + index}>
            Try this example <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </div>
  );
}
