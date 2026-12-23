import { it, expect, vi } from "vitest";
vi.mock("../src/server/auth", () => ({
  account: vi.fn(async () => ({
    id: "test-admin",
    display_name: "Admin",
    role: "admin",
    workspace_id: "test-ws",
    class_name: null,
  })),
  permitted: () => true,
}));
import { interpret } from "../src/lib/interpret";
import { POST } from "../src/app/api/interpret/route";
const offline = async () => {
  throw Error("timeout");
};
const patil = { resource: "Patil", from: 660, to: 780 };
it("understands variants and ranges", async () => {
  for (const msg of [
    "Patil sir is on leave after 11",
    "Patil sir won’t be there post 11",
  ])
    expect(await interpret(msg, offline)).toEqual({
      kind: "ready",
      blocks: [patil],
      source: "limited",
    });
  expect(await interpret("Patil unavailable until 11", offline)).toMatchObject({
    blocks: [{ resource: "Patil", from: 600, to: 660 }],
  });
  expect(await interpret("Lab 2 PCs are down today", offline)).toMatchObject({
    blocks: [{ resource: "Lab 2", from: 600, to: 780 }],
  });
  expect(
    await interpret("Joshi is unavailable from 11 to 12", offline),
  ).toMatchObject({ blocks: [{ resource: "Joshi", from: 660, to: 720 }] });
  expect(
    await interpret("Patil and Joshi are absent today", offline),
  ).toMatchObject({ blocks: [{}, {}] });
  expect(
    await interpret("Patil is out after 11", async () => ({
      items: [{ ...patil, mention: "Patil", when: "after 11" }],
    })),
  ).toMatchObject({ source: "ai", blocks: [patil] });
});
it("asks before editing", async () => {
  for (const msg of [
    "Sir is absent",
    "Lab 2 is down today and Smith is absent today",
    "Patil might be absent today",
    "Patil is not absent today",
    "Patil is sick",
    "Patil is absent tomorrow",
    "Patil is absent and present today",
    "Patil is absent after 9 pm",
    "Room 405 closed today",
  ])
    expect((await interpret(msg, offline)).kind, msg).toBe("clarify");
  expect(
    (
      await interpret("Patil is unavailable today", async () => ({
        items: [
          {
            resource: "405",
            from: 600,
            to: 780,
            mention: "405",
            when: "today",
          },
        ],
      }))
    ).kind,
  ).toBe("clarify");
  expect(
    (await interpret("Patil is unavailable today", async () => ({}))).source,
  ).toBe("limited");
});
it("rejects bad requests", async () => {
  for (const body of [
    "!",
    JSON.stringify({ text: " " }),
    JSON.stringify({ text: "a".repeat(501) }),
  ])
    expect(
      (await POST(new Request("http://localhost", { method: "POST", body })))
        .status,
    ).toBe(400);
});
it("rejects partial, truncated and swapped interpretations", async () => {
  const patil = {
    mention: "Patil",
    resource: "Patil",
    when: "after 11",
    from: 660,
    to: 780,
  };
  const lab = {
    mention: "Lab 2",
    resource: "Lab 2",
    when: "today",
    from: 600,
    to: 780,
  };
  for (const [text, items] of [
    ["Lab 2 is down today and Smith is absent today", [lab]],
    ["Patil is absent after 11:30", [patil]],
    ["Patil is absent today and Lab 2 is down after 11", [patil, lab]],
  ] as const)
    expect((await interpret(text, async () => ({ items }))).kind, text).toBe(
      "clarify",
    );
});
it("handles custom catalogs with special characters and word boundaries", async () => {
  const custom = {
    teachers: ["Dr. Rao (CS)", "Mehta"],
    rooms: ["Lab 1", "Lab 10", "201"],
    labs: ["Lab 1", "Lab 10"],
    starts: [540, 600, 660],
    windows: [],
    lectures: [
      {
        id: "l0",
        group: "TY-A",
        subject: "AI",
        kind: "classroom" as const,
        original: { start: 540, duration: 60, teacher: "Dr. Rao (CS)", room: "201" },
      },
      {
        id: "l1",
        group: "TY-B",
        subject: "ML Lab",
        kind: "lab" as const,
        original: { start: 600, duration: 60, teacher: "Mehta", room: "Lab 10" },
      },
    ],
  };
  const r1 = await interpret("Lab 10 is closed today", offline, custom);
  expect(r1).toEqual({
    kind: "ready",
    source: "limited",
    blocks: [{ resource: "Lab 10", from: 540, to: 660 }],
  });
  const r2 = await interpret(
    "Dr. Rao (CS) is absent today and Mehta is unavailable after 10",
    offline,
    custom,
  );
  expect(r2).toEqual({
    kind: "ready",
    source: "limited",
    blocks: [
      { resource: "Dr. Rao (CS)", from: 540, to: 660 },
      { resource: "Mehta", from: 600, to: 660 },
    ],
  });
});
