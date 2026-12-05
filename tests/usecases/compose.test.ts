import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import { runCompose } from "@/server/usecases/compose";

describe("compose use-case", () => {
  it("composes all unresolved questions when ids are omitted", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form as soon as possible.",
    );
    const outcome = runCompose({ analysis });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.message.question_ids.length).toBeGreaterThan(0);
    expect(outcome.message.body).toContain(
      "To finalize the project brief",
    );
  });

  it("rejects an invalid analysis payload", () => {
    const outcome = runCompose({ analysis: {}, question_ids: [] });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
  });

  it("rejects unknown question ids", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form as soon as possible.",
    );
    const outcome = runCompose({
      analysis,
      question_ids: ["q-does-not-exist"],
    });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
    expect(outcome.error).toContain("Unknown question id");
  });
});
