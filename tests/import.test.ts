import { it, expect } from "vitest";
import { importDay, parseCsv } from "../src/lib/import";
import { preview } from "../src/lib/solve";
import { notices } from "../src/lib/notices";
const row = ["09:00-10:30", "TY-C", "Physics", "Rao", "A1", "Classroom"];
it("imports real sessions", () => {
  const rows = parseCsv(
    'Time,Class,Subject,Faculty,Room,Type\r\n09:00-10:30,TY-C,"Physics, II",Rao,A1,Classroom',
    0,
  );
  expect(rows[0][2]).toBe("Physics, II");
  const d = importDay([row], [["Singh", "09:00-10:30", "Teacher"]]);
  const r = preview(d, [{ resource: "Rao", from: 540, to: 630 }], "later");
  expect(notices(d, r.next)["TY-C"]).toContain("10:30 AM with Singh");
  expect(() => importDay([row, [...row]], [])).toThrow(
    /Rao, A1 and TY-C are already booked/,
  );
  const dupNumeric = ["10:00-11:00", "SY-A", "DSA", "Patil", "301", "Classroom"];
  expect(() => importDay([dupNumeric, [...dupNumeric]], [])).toThrow(
    /Patil, Room 301 and SY-A are already booked/,
  );
  expect(() => importDay([row], [["Rao", "10:00-11:00", "Teacher"]])).toThrow(
    /busy/i,
  );
});
