import { expect, it, vi } from "vitest";
import { POST } from "../src/app/api/interpret/route";
it("uses Groq only on the server", async () => {
  vi.stubEnv("GROQ_API_KEY", "fake-test-key");
  vi.stubEnv("GROQ_MODEL", "test-model");
  const fetcher = vi.fn(async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              items: [
                {
                  mention: "Patil",
                  resource: "Patil",
                  when: "after 11",
                  from: 660,
                  to: 780,
                },
              ],
            }),
          },
        },
      ],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  try {
    const r = await POST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ text: "Patil is out after 11" }),
      }),
    );
    expect(await r.json()).toMatchObject({ source: "ai" });
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.groq.com/openai/v1/chat/completions",
      expect.anything(),
    );
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
