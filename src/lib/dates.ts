import { Placement, period, label } from "./day";
export const dateToday = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
    new Date(),
  );
export const formatSlot = (p: Placement) =>
  [period(p.start, p.duration), p.teacher, label(p.room)].join(" · ");
export function plus(date: string, offset: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}
export const week = (date: string) =>
  Array.from({ length: 7 }, (_, i) =>
    plus(date, i - ((new Date(date).getUTCDay() + 6) % 7)),
  );
export const caption = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
export const formatTimestamp = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
export const formatDatesInText = (text: string) =>
  text.replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (m) => {
    const parsed = new Date(m);
    return Number.isNaN(parsed.getTime()) ? m : caption(m);
  });
