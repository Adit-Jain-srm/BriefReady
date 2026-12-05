import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import { runAnalyze } from "@/server/usecases/analyze";
import { runCompare } from "@/server/usecases/compare";
import { runReply } from "@/server/usecases/reply";

describe("API use-case contracts", () => {
  it("analyze rejects short input without leaking body", async () => {
    const outcome = await runAnalyze({ request: "too short" });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
    expect(outcome.error.toLowerCase()).not.toContain("too short");
  });

  it("analyze returns Zod-valid analysis with readiness", async () => {
    const prev = process.env.BRIEFREADY_FORCE_RULES;
    process.env.BRIEFREADY_FORCE_RULES = "1";
    try {
      const outcome = await runAnalyze({
        request: "Build a website with a contact form by March 1.",
      });
      expect(outcome.ok).toBe(true);
      if (!outcome.ok) return;
      expect(outcome.result.readiness.band).toBeTruthy();
      expect(outcome.result.coverage).toBeTruthy();
      expect(outcome.result.invention_audit).toBeTruthy();
      expect(
        outcome.result.checklist
          .filter((c) => c.status === "confirmed")
          .every((c) => !/budget|timeline|deadline/i.test(c.label) || /excluded/i.test(c.label)),
      ).toBe(true);
    } finally {
      if (prev === undefined) delete process.env.BRIEFREADY_FORCE_RULES;
      else process.env.BRIEFREADY_FORCE_RULES = prev;
    }
  });

  it("compare validates payload and returns drift summary", async () => {
    const outcome = await runCompare({
      baseline: "Build a website with a contact form.",
      revised: "Build a website with a contact form and an admin dashboard.",
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.report.summary.added).toBeGreaterThan(0);
    expect(outcome.baseline.readiness).toBeTruthy();
    expect(outcome.revised.readiness).toBeTruthy();
    expect(outcome.impact).toBeTruthy();
    expect(["low", "medium", "high"]).toContain(outcome.impact.severity);
  });

  it("compare rejects invalid JSON shape", async () => {
    const outcome = await runCompare({ baseline: "x" });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
  });

  it("reply rejects vague answers and validates response", async () => {
    const analysis = analyzeRequest("Build a website ASAP with a contact form.");
    const timelineQ = analysis.questions.find((q) => q.category === "timeline");
    expect(timelineQ).toBeTruthy();
    const bad = await runReply({
      analysis,
      answers: [{ question_id: timelineQ!.id, answer_text: "soon" }],
    });
    expect(bad.ok).toBe(true);
    if (!bad.ok) return;
    expect("applied" in bad.result).toBe(true);
    if ("applied" in bad.result) {
      expect(bad.result.applied[0]?.ok).toBe(false);
    }
  });
});
