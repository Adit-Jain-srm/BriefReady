import { describe, expect, it } from "vitest";
import { analyzeRequest } from "@/core";
import {
  adjustStatusForIntent,
  inferIntent,
} from "@/core/semantic/intent";
import { isLocallyNegated, conflictFamily } from "@/core/semantic";

describe("intent ontology", () => {
  it("treats already-have language as current_state unclear", () => {
    const result = analyzeRequest(
      "We already have a contact form. Please build a website for the marketing team.",
    );
    const form = result.requirements.find((r) =>
      /contact form/i.test(r.title),
    );
    expect(form?.intent).toBe("current_state");
    expect(form?.status).not.toBe("confirmed");

    const site = result.requirements.find((r) => /website/i.test(r.title));
    expect(site?.status).toBe("confirmed");
    expect(site?.intent).toBe("deliverable");
  });

  it("inferIntent marks exclusions", () => {
    const intent = inferIntent(
      "No payment gateway",
      {
        title: "Payment",
        category: "feature",
        proposed_status: "excluded",
        source_quote: "payment",
        explanation: "Excluded",
        polarity: "exclude",
      },
      { start: 3, end: 10 },
    );
    expect(intent).toBe("exclusion");
  });

  it("adjustStatusForIntent demotes preference confirmed", () => {
    const adj = adjustStatusForIntent("confirmed", "preference");
    expect(adj.status).toBe("unclear");
  });
});

describe("local negation", () => {
  it("does not exclude login when only payment is negated", () => {
    const clause = "No payment but include login.";
    expect(isLocallyNegated(clause, "payment")).toBe(true);
    expect(isLocallyNegated(clause, "login")).toBe(false);
  });
});

describe("conflict family keys", () => {
  it("groups distinct timeline values under timeline", () => {
    expect(conflictFamily("timeline:december-10")).toBe("timeline");
    expect(conflictFamily("timeline:december-25")).toBe("timeline");
    expect(conflictFamily("feature:contact-form")).toBe("feature:contact-form");
  });
});
