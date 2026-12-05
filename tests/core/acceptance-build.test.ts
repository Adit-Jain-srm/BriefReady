import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildAcceptanceCriteria,
  type Requirement,
} from "@/core";

describe("acceptance criteria builder", () => {
  it("proposes criteria only from confirmed deliverables and features", () => {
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

    const criteria = buildAcceptanceCriteria(analysis);
    expect(criteria.length).toBeGreaterThan(0);
    expect(criteria.every((criterion) => criterion.status === "proposed")).toBe(
      true,
    );
    expect(
      criteria.some((criterion) =>
        criterion.requirement_ids.includes(unclear.id),
      ),
    ).toBe(false);
    expect(
      criteria.every((criterion) =>
        criterion.evidence_quotes.every((quote) => quote.length > 0),
      ),
    ).toBe(true);
  });
});
