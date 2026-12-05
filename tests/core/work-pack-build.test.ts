import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildWorkPack,
  type Requirement,
} from "@/core";

describe("work pack builder", () => {
  it("creates evidence-linked tasks from confirmed scope only", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form and admin dashboard.",
    );
    const unclear: Requirement = {
      id: "req-unclear",
      title: "Unclear reporting feature",
      category: "feature",
      status: "unclear",
      source_quote: "some reporting",
      source_start: 0,
      source_end: 14,
      explanation: "Unclear",
      missing_details: [],
      provenance: "rules",
      polarity: "include",
      claim_key: "feature:reporting",
    };
    analysis.requirements.push(unclear);

    const workPack = buildWorkPack(analysis);
    expect(workPack.tasks.length).toBeGreaterThan(0);
    expect(
      workPack.tasks.some((task) =>
        task.requirement_ids.includes(unclear.id),
      ),
    ).toBe(false);
    expect(
      workPack.tasks.every(
        (task) =>
          task.requirement_ids.length > 0 &&
          task.evidence_quotes.length > 0 &&
          task.evidence_quotes.every((quote) => quote.length > 0),
      ),
    ).toBe(true);
  });
});
