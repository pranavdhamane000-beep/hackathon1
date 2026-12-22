import Papa from "papaparse";
import { Day, last, sample, period } from "./day";
import { caption } from "./dates";
import { changed } from "./solve";
export function exportRows(day: Day) {
  return [...(day.catalog ?? sample).lectures]
    .sort((a, b) => last(day.rows[a.id]).start - last(day.rows[b.id]).start)
    .map((l) => {
      const e = day.rows[l.id],
        p = last(e);
      return [
        period(p.start, p.duration),
        l.group,
        l.subject,
        e.placement ? p.teacher : "—",
        e.placement ? p.room : "—",
        e.placement
          ? changed(l.original, p)
            ? "Updated"
            : "Scheduled"
          : "Unresolved",
      ];
    });
}
const head = ["Time", "Class", "Subject", "Faculty", "Room", "Status"];
export async function download(
  day: Day,
  name: string,
  date: string,
  format: "pdf" | "csv",
) {
  const rows = exportRows(day);
  const file = name.replace(/[^\p{L}\p{N} -]/gu, "_") + " " + date;
  if (format === "csv") {
    const data = Papa.unparse(
      [["Schedule", "Date", ...head], ...rows.map((r) => [name, date, ...r])],
      { escapeFormulae: true },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(["\ufeff", data], { type: "text/csv;charset=utf-8" }),
    );
    a.download = file + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return;
  }
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "landscape", format: "a4", unit: "mm" });
  await document.fonts.ready;
  const page = document.createElement("canvas");
  page.width = 2100;
  page.height = 1484;
  const ctx = page.getContext("2d")!;
  const widths = [400, 245, 395, 340, 260, 300];
  let y = 0;
  function paint(values: string[], header = false, even = false) {
    ctx.font = (header ? "700 " : "500 ") + "29px Arial";
    const cells = values.map((v, i) => {
      const lines = [""];
      for (const char of v) {
        const j = lines.length - 1;
        if (ctx.measureText(lines[j] + char).width > widths[i] - 40)
          lines.push(char);
        else lines[j] += char;
      }
      return lines;
    });
    const height = 36 * Math.max(...cells.map((c) => c.length)) + 36;
    if (y + height > 1420) {
      finish();
      doc.addPage();
      start();
    }
    ctx.fillStyle = header ? "#173866" : even ? "#eff5fc" : "white";
    ctx.fillRect(80, y, 1940, height);
    let x = 80;
    ctx.font = (header ? "700 " : "500 ") + "29px Arial";
    cells.forEach((lines, i) => {
      ctx.fillStyle = header
        ? "white"
        : values[5] === "Unresolved"
          ? "#94490f"
          : "#172943";
      lines.forEach((line, n) => ctx.fillText(line, x + 18, y + 44 + n * 36));
      x += widths[i];
    });
    y += height;
  }
  function finish() {
    doc.addImage(page.toDataURL("image/jpeg", 0.94), "JPEG", 0, 0, 297, 210);
  }
  function start() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, page.width, page.height);
    ctx.fillStyle = "#183862";
    ctx.font = "bold 46px Arial";
    ctx.fillText(name, 80, 95, 1300);
    ctx.font = "32px Arial";
    ctx.fillText(caption(date) + "  ·  ClassRescue", 1480, 94, 540);
    y = 155;
    paint(head, true);
  }
  start();
  rows.forEach((row, i) => paint(row, false, i % 2 === 0));
  finish();
  doc.save(file + ".pdf");
}
