import { it, expect } from "vitest";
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
