import { afterEach, describe, expect, it } from "vitest";
import { runAnalyze } from "@/server/usecases/analyze";
import { runAnalyzeStream } from "@/server/usecases/analyze-stream";

afterEach(() => {
  delete process.env.BRIEFREADY_FORCE_RULES;
});

describe("analyze JSON ↔ stream parity", () => {
  it("runAnalyze returns the same result as the stream terminal event", async () => {
    process.env.BRIEFREADY_FORCE_RULES = "1";
    const body = {
      request:
        "Build a marketing website with a contact form, blog, and a March 1 deadline for Acme Co.",
    };

    const json = await runAnalyze(body);
    expect(json.ok).toBe(true);
    if (!json.ok) return;

    let streamed = null;
    for await (const event of runAnalyzeStream(body)) {
      if (event.event === "result") streamed = event.data;
    }
    expect(streamed).not.toBeNull();
    expect(streamed?.original_request).toBe(json.result.original_request);
    expect(streamed?.requirements.length).toBe(json.result.requirements.length);
    expect(streamed?.readiness.score).toBe(json.result.readiness.score);
    expect(streamed?.meta.mode).toBe(json.result.meta.mode);
  });
});
