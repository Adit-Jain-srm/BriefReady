import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildConflictLedger,
  conflictFamily,
  extractOpenVocabCandidates,
} from "@/core";

const SAMPLE = `Please build a 5-page marketing website in Next.js with a contact form (name, email, message) that emails submissions to hello@example.com. Include an admin dashboard for viewing form submissions. Client will supply brand guidelines by 15 March. Budget is $4,500. Acceptance: mobile responsive, Lighthouse performance over 90, and sign-off from the marketing lead. Do not include a blog in v1.`;

describe("resolve quality — sample marketing brief", () => {
  it("does not invent form-field fragment features from parentheticals", () => {
    const open = extractOpenVocabCandidates(SAMPLE);
    expect(open.some((c) => /^email$/i.test(c.title))).toBe(false);
    expect(open.some((c) => /message\)/i.test(c.title))).toBe(false);
    expect(open.some((c) => /blog/i.test(c.title) && c.polarity === "exclude")).toBe(
      true,
    );
  });

  it("keeps open-vocab claim families entity-specific", () => {
    expect(conflictFamily("feature:open:email")).toBe("feature:open:email");
    expect(conflictFamily("feature:open:a-blog-in-v1")).toBe(
      "feature:open:a-blog-in-v1",
    );
    expect(conflictFamily("feature:login")).toBe("feature:login");
    expect(conflictFamily("budget:$4500")).toBe("budget");
  });

  it("does not create a mega feature include/exclude conflict on the sample", () => {
    const result = analyzeRequest(SAMPLE);
    const featureConflict = result.conflicts.find((c) =>
      c.family.startsWith("feature"),
    );
    expect(featureConflict).toBeUndefined();

    const titles = result.requirements.map((r) => r.title.toLowerCase());
    expect(titles.some((t) => t === "email")).toBe(false);
    expect(titles.some((t) => t.includes("message)"))).toBe(false);

    const blog = result.requirements.find((r) => /blog/i.test(r.title));
    expect(blog?.status).toBe("excluded");

    const featureQuestions = result.questions.filter((q) =>
      /Which features must ship/i.test(q.question),
    );
    expect(featureQuestions.length).toBeLessThanOrEqual(2);
    expect(result.questions.length).toBeLessThanOrEqual(10);
  });

  it("does not treat restated budget titles as conflicting values", () => {
    const ledger = buildConflictLedger([
      {
        id: "req-001",
        title: "Budget: $4,500",
        category: "budget",
        status: "confirmed",
        source_quote: "$4,500",
        source_start: 0,
        source_end: 6,
        explanation: "Budget figure",
        missing_details: [],
        provenance: "rules",
        polarity: "include",
        claim_key: "budget:$4,500",
      },
      {
        id: "req-002",
        title: "Project budget",
        category: "budget",
        status: "unclear",
        source_quote: "Budget is $4,500",
        source_start: 10,
        source_end: 26,
        explanation: "Azure restatement",
        missing_details: [],
        provenance: "azure+verified",
        polarity: "include",
        claim_key: "budget:project",
      },
    ]);
    expect(ledger).toHaveLength(0);
  });
});
