import { describe, expect, it } from "vitest";
import { EVAL_CASES } from "@/evals/cases";
import { runEvalCase } from "@/evals/assert";
import { runAllEvals } from "@/evals/run";

describe("labelled eval harness", () => {
  it("loads all fixtures with unique ids", () => {
    const ids = EVAL_CASES.map((c) => c.id);
    expect(ids.length).toBeGreaterThanOrEqual(8);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("runAllEvals aggregates without import side effects", () => {
    const summary = runAllEvals();
    expect(summary.passed + summary.failed).toBe(EVAL_CASES.length);
    expect(summary.failed).toBe(0);
  });

  it.each(EVAL_CASES.map((c) => [c.id, c] as const))(
    "passes fixture %s",
    (_id, c) => {
      const result = runEvalCase(c);
      expect(result.failures, JSON.stringify(result.failures, null, 2)).toEqual(
        [],
      );
      expect(result.ok).toBe(true);
    },
  );
});
