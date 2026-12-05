import { describe, expect, it } from "vitest";
import { analyzeImpact, analyzeRequest, compareAnalyses } from "@/core";

describe("impact analysis", () => {
  it("reports new confirmed scope as a medium-risk expansion", () => {
    const baseline = analyzeRequest("Build a website with a contact form.");
    const revised = analyzeRequest(
      "Build a website with a contact form and an admin dashboard.",
    );
    const drift = compareAnalyses(baseline, revised);
    const impact = analyzeImpact(baseline, revised, drift);

    expect(impact.changed_claims.length).toBeGreaterThan(0);
    expect(
      impact.risk_flags.some((flag) => flag.code === "scope_expansion"),
    ).toBe(true);
    expect(impact.summary.changed_claim_count).toBe(
      impact.changed_claims.length,
    );
    expect(impact.changed_claims.map((claim) => claim.claim_key)).toEqual(
      [...impact.changed_claims]
        .map((claim) => claim.claim_key)
        .sort((a, b) => a.localeCompare(b)),
    );
  });

  it("marks removal of confirmed scope as high severity", () => {
    const baseline = analyzeRequest(
      "Build a website with a contact form and admin dashboard.",
    );
    const revised = analyzeRequest("Build a website.");
    const impact = analyzeImpact(baseline, revised);

    expect(impact.severity).toBe("high");
    expect(
      impact.risk_flags.some(
        (flag) => flag.code === "removed_confirmed_scope",
      ),
    ).toBe(true);
  });
});
