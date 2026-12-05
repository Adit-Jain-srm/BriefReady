import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  auditBriefInvention,
  buildCoverageLedger,
  extractOpenVocabCandidates,
  segmentMeaningfulClauses,
  verifyExactQuote,
} from "@/core";
import { repairFailedQuotes } from "@/server/providers/azure/quote-repair";

describe("source coverage ledger", () => {
  it("flags unused meaningful clauses", () => {
    const source =
      "Build a website with a contact form. Also migrate the legacy CRM overnight.";
    const analysis = analyzeRequest(source);
    expect(analysis.coverage.unused.length).toBeGreaterThan(0);
    expect(
      analysis.coverage.unused.some((u) => /CRM|migrate/i.test(u.text)),
    ).toBe(true);
    expect(analysis.meta.unused_clause_count).toBe(
      analysis.coverage.unused.length,
    );
  });

  it("marks contact-form clause as covered", () => {
    const source = "Build a website with a contact form.";
    const analysis = analyzeRequest(source);
    const covered = analysis.coverage.spans.filter((s) => s.covered);
    expect(covered.length).toBeGreaterThan(0);
  });

  it("ignores short filler-only segments", () => {
    const spans = segmentMeaningfulClauses("Hi.\nOk.\nThanks.");
    expect(spans.length).toBe(0);
    const report = buildCoverageLedger("Hi.\nOk.", []);
    expect(report.unused).toEqual([]);
    expect(report.coverage_ratio).toBe(1);
  });
});

describe("open-vocabulary fallback", () => {
  it("extracts unfamiliar coordinated features", () => {
    const source =
      "Please include a loyalty ledger, waitlist lottery, and referral tree.";
    const candidates = extractOpenVocabCandidates(source);
    expect(candidates.length).toBeGreaterThanOrEqual(2);
    expect(
      candidates.some((c) => /loyalty/i.test(c.title) || /loyalty/i.test(c.source_quote)),
    ).toBe(true);
    for (const c of candidates) {
      expect(verifyExactQuote(source, c.source_quote).ok).toBe(true);
      expect(c.claim_key?.startsWith("feature:open:")).toBe(true);
    }
  });

  it("does not duplicate known lexicon features", () => {
    const source = "Please include a contact form and a dashboard.";
    const candidates = extractOpenVocabCandidates(source);
    expect(
      candidates.every(
        (c) =>
          !/contact\s+form/i.test(c.source_quote) &&
          !/dashboard/i.test(c.source_quote),
      ),
    ).toBe(true);
  });

  it("surfaces open-vocab items in full analysis", () => {
    const analysis = analyzeRequest(
      "Build an app. Please include a loyalty ledger and waitlist lottery.",
    );
    const open = analysis.requirements.filter((r) =>
      r.claim_key.startsWith("feature:open:"),
    );
    expect(open.length).toBeGreaterThan(0);
    expect(open.every((r) => r.source_quote.length > 0)).toBe(true);
  });
});

describe("invention audit", () => {
  it("marks confirmed brief lines as backed and TBC as placeholder", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form by March 1. Budget is $4000.",
    );
    expect(analysis.invention_audit.items.length).toBeGreaterThan(0);
    expect(analysis.invention_audit.summary.placeholder).toBeGreaterThan(0);

    const audit = auditBriefInvention(
      [
        {
          id: "confirmed",
          heading: "Confirmed",
          body: "- Contact form\n- Invented teleportation portal",
          status: "confirmed",
          related_requirement_ids: [],
        },
      ],
      analysis.requirements,
    );
    expect(audit.items.some((i) => i.verdict === "backed")).toBe(true);
    expect(
      audit.items.some(
        (i) =>
          i.verdict === "invented" && /teleportation/i.test(i.line),
      ),
    ).toBe(true);
  });

  it("flags excluded-aligned lines as contradictory", () => {
    const analysis = analyzeRequest(
      "Build a website. No payment gateway. Include a contact form.",
    );
    const excluded = analysis.requirements.find((r) => r.status === "excluded");
    if (!excluded) {
      // rules may mark payment as excluded via polarity — fall back to synthetic
      const synthetic = [
        ...analysis.requirements,
        {
          ...analysis.requirements[0]!,
          id: "req-ex",
          title: "Payment / checkout",
          status: "excluded" as const,
          polarity: "exclude" as const,
          claim_key: "feature:payment",
          source_quote: "No payment gateway",
        },
      ];
      const audit = auditBriefInvention(
        [
          {
            id: "confirmed",
            heading: "Confirmed",
            body: "- Payment / checkout",
            status: "confirmed",
            related_requirement_ids: [],
          },
        ],
        synthetic,
      );
      expect(audit.items[0]?.verdict).toBe("contradictory");
      return;
    }
    const audit = auditBriefInvention(
      [
        {
          id: "confirmed",
          heading: "Confirmed",
          body: `- ${excluded.title}`,
          status: "confirmed",
          related_requirement_ids: [],
        },
      ],
      analysis.requirements,
    );
    expect(audit.items[0]?.verdict).toBe("contradictory");
  });
});

describe("quote-repair helper", () => {
  it("skips repair when all quotes already verify", async () => {
    const source = "Build a website with a contact form.";
    const result = await repairFailedQuotes(source, {
      candidates: [
        {
          title: "Contact form",
          category: "feature",
          proposed_status: "confirmed",
          source_quote: "contact form",
          explanation: "from source",
        },
      ],
      questions: [],
    });
    expect(result.attempted).toBe(false);
    expect(result.failed_before).toBe(0);
    expect(result.fixed).toBe(0);
  });

  it("reports failed quotes without calling Azure when unconfigured for repair path", async () => {
    const prev = process.env.BRIEFREADY_FORCE_RULES;
    process.env.BRIEFREADY_FORCE_RULES = "1";
    try {
      const source = "Build a website with a contact form.";
      const result = await repairFailedQuotes(source, {
        candidates: [
          {
            title: "Contact form",
            category: "feature",
            proposed_status: "confirmed",
            source_quote: "a contact frm",
            explanation: "typo quote",
          },
        ],
        questions: [],
      });
      expect(result.failed_before).toBe(1);
      expect(result.attempted).toBe(false);
      expect(result.fixed).toBe(0);
    } finally {
      if (prev === undefined) delete process.env.BRIEFREADY_FORCE_RULES;
      else process.env.BRIEFREADY_FORCE_RULES = prev;
    }
  });
});
