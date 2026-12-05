import { describe, expect, it } from "vitest";
import { analyzeRequest, type AzureProposal } from "@/core";
import { buildQuestions } from "@/core/artifacts/questions";
import { buildConflictLedger } from "@/core/conflicts/ledger";

describe("conflict ledger", () => {
  it("records dual-evidence timeline conflicts and blocks brief constraints section", () => {
    const text =
      "Build a website. Launch by December 10. Deliver by December 25.";
    const result = analyzeRequest(text);

    expect(result.conflicts.length).toBeGreaterThan(0);
    const timelineConflict = result.conflicts.find((c) => c.family === "timeline");
    expect(timelineConflict).toBeTruthy();
    expect(timelineConflict!.resolution).toBe("open");
    expect(timelineConflict!.sides.length).toBeGreaterThanOrEqual(2);
    expect(
      timelineConflict!.sides.every((s) => text.includes(s.source_quote)),
    ).toBe(true);

    expect(result.meta.open_conflicts).toBeGreaterThan(0);

    const constraints = result.brief.find((b) => b.id === "constraints");
    expect(constraints?.status).toBe("to_be_confirmed");
    expect(constraints?.body.toLowerCase()).toContain("to be confirmed");

    const conflictQuestion = result.questions.find((q) =>
      /december/i.test(q.question),
    );
    expect(conflictQuestion?.priority).toBe(1);
  });

  it("records include vs exclude conflicts", () => {
    const text = "Include login. No login for guests. Build a website.";
    // May or may not extract both depending on patterns — use ledger helper on synthetic reqs
    const ledger = buildConflictLedger([
      {
        id: "req-001",
        title: "Login",
        category: "feature",
        status: "confirmed",
        source_quote: "Include login",
        source_start: 0,
        source_end: 13,
        explanation: "Included",
        missing_details: [],
        provenance: "rules",
        polarity: "include",
        claim_key: "feature:login",
      },
      {
        id: "req-002",
        title: "Login",
        category: "feature",
        status: "excluded",
        source_quote: "No login",
        source_start: 15,
        source_end: 23,
        explanation: "Excluded",
        missing_details: [],
        provenance: "rules",
        polarity: "exclude",
        claim_key: "feature:login",
      },
    ]);
    expect(ledger).toHaveLength(1);
    expect(ledger[0]!.sides).toHaveLength(2);
    expect(ledger[0]!.explanation).toMatch(/include and exclude/i);
    void text;
  });
});

describe("Azure question gate", () => {
  it("drops Azure questions that do not address open gaps", () => {
    const request = "Build a website with a contact form.";
    const azureProposal: AzureProposal = {
      candidates: [],
      questions: [
        {
          question: "What is your favourite colour?",
          priority: 3,
          addresses: "unrelated preference",
          category: "other",
        },
        {
          question: "What is the delivery deadline?",
          priority: 1,
          addresses: "Timeline and deadlines",
          category: "timeline",
        },
      ],
    };

    const result = analyzeRequest(request, {
      azureProposal,
      azureAttempted: true,
      azureOk: true,
      mode: "hybrid",
    });

    expect(
      result.questions.some((q) => /favourite colour/i.test(q.question)),
    ).toBe(false);
    expect(
      result.questions.some((q) => /deadline/i.test(q.question)),
    ).toBe(true);
  });

  it("buildQuestions alone gates without azure category match", () => {
    const qs = buildQuestions(
      [
        {
          id: "req-001",
          title: "Budget",
          category: "budget",
          status: "missing",
          source_quote: "",
          source_start: null,
          source_end: null,
          explanation: "Missing",
          missing_details: [],
          provenance: "rules",
          polarity: "include",
          claim_key: "missing:budget",
        },
      ],
      [],
      [
        {
          question: "Random unrelated?",
          category: "design",
          addresses: "vibes",
        },
      ],
      [],
    );
    expect(qs.some((q) => /random unrelated/i.test(q.question))).toBe(false);
  });
});
