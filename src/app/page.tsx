import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  CirclePlay,
  Plus,
  Check,
  MessagesSquare,
  CalendarCheck2,
  Send,
} from "lucide-react";
import Brand from "./brand";
import Demo from "./demo";
const questions = [
  [
    "Can I try ClassRescue without signing up?",
    "Yes. Open the dashboard to try the four sample lectures. Each browser has a separate demo timetable.",
  ],
  [
    "What if no teacher or room is available?",
    "The lecture stays visible as unresolved. You’ll see what blocked the repair, and you can still apply the other valid changes.",
  ],
  [
    "Will a second report undo my earlier work?",
    "ClassRescue checks your updated timetable. It keeps valid repairs and flags any substitute or room affected by the new report.",
  ],
  [
    "Can it move a lecture?",
    "It checks the current period first. If a later time helps, you can approve the move or keep the original times.",
  ],
  [
    "Are notices sent automatically?",
    "No. You can read and copy a notice after applying the change, then share it with the right class group.",
  ],
];
const steps = [
  [
    MessagesSquare,
    "Describe the change",
    "Type what happened and when, just as you’d tell a colleague.",
  ],
  [
    CalendarCheck2,
    "Review the fix",
    "See affected classes and check the proposed teacher, room or time.",
  ],
  [
    Send,
    "Share the update",
    "Apply the changes and copy a short notice for each affected class.",
  ],
] as const;
export default function Home() {
  return (
    <div className="home">
      <header>
        <div className="shell nav">
          <Brand />
          <nav>
            <a href="#how">How it works</a>
            <a href="#examples">Examples</a>
            <a href="#faq">FAQ</a>
          </nav>
          <Link className="btn compact" href="/dashboard">
            Open dashboard <ArrowUpRight size={19} />
          </Link>
        </div>
      </header>
      <main>
        <section className="hero">
          <div className="shell intro">
            <h1 className="ts-title">
              Keep classes
              <br />
              <span>
                on track.
                <svg
                  viewBox="0 0 375 26"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 22 Q139 -9 365 12 Q373 14 365 16 Q180 9 8 26 Z"
                    fill="#ff943e"
                  />
                </svg>
              </span>
            </h1>
            <p>
              Turn last-minute teacher absences and room changes into a
              clash-free timetable with a little help from AI.
            </p>
            <div className="actions">
              <Link className="btn ts-button" href="/dashboard">
                Open dashboard <ArrowRight size={21} />
              </Link>
              <a href="#examples">
                <CirclePlay size={24} />
                Try an example
              </a>
            </div>
            <svg
              className="plane"
              viewBox="0 0 250 140"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M3 115C68 143 146 72 104 67S87 135 192 45"
                stroke="#315474"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="6 7"
              />
              <g stroke="#224578" strokeWidth="2.8" strokeLinejoin="round">
                <path d="M162 26 240 6 210 68 194 42Z" fill="white" />
                <path d="m194 42 46-36-57 30 2 24Z" fill="#89bafe" />
                <path d="m185 60 13-11-4-7Z" fill="#265cba" />
              </g>
            </svg>
          </div>
        </section>
        <section id="how" className="shell chunk">
          <h2>How it works</h2>
          <div className="walk">
            {steps.map(([Icon, title, desc]) => (
              <div key={title}>
                <span>
                  <Icon size={29} />
                </span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </section>
        <section id="examples" className="pale">
          <div className="shell chunk">
            <h2>See a repair in action</h2>
            <p className="lead">
              Choose a disruption to preview the difference on a sample
              timetable.
            </p>
            <Demo />
          </div>
        </section>
        <div className="shell chunk details">
          <section>
            <h2>What gets checked?</h2>
            <p>
              Every proposal is checked against the other lectures and the day’s
              availability.
            </p>
            <ul>
              {[
                "One lecture per teacher, class and room at a time",
                "A suitable lab for every practical session",
                "Existing changes and all reported absences",
              ].map((t) => (
                <li key={t}>
                  <Check />
                  {t}
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h2>You make the call.</h2>
            <p>
              Check that the substitute can teach the subject. Approve any move
              to a later period, or keep the original time.
            </p>
            <section>
              <blockquote>
                “SY-B · Today
                <br />
                DSA 11 AM – 12 PM with Joshi in Room 302.”
                <small>Sample student notice</small>
              </blockquote>
            </section>
          </section>
        </div>
        <section id="faq" className="chunk shell">
          <h2>Common questions</h2>
          {questions.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus size={20} />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
        <section className="end">
          <h2>Ready for the next change?</h2>
          <Link className="btn" href="/dashboard">
            Open dashboard <ArrowRight size={20} />
          </Link>
        </section>
      </main>
      <footer className="shell nav">
        <Brand />
        <a href="#how">How it works</a>
        <a href="#faq">FAQ</a>
      </footer>
    </div>
  );
}
