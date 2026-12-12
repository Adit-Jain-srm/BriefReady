import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  applyReply,
  chooseConflictSide,
  compareAnalyses,
  evidenceCorpus,
  scoreReadiness,
} from "@/core";

describe("readiness score", () => {
  it("scores higher when more gap categories are confirmed", () => {
    const thin = analyzeRequest("Build a website.");
    const rich = analyzeRequest(
      "Build a 5-page website with a contact form by March 1. Budget is $4000. Client will provide copy. Acceptance: mobile responsive sign-off.",
    );
    const a = scoreReadiness(thin.gaps);
    const b = scoreReadiness(rich.gaps);
    expect(b.score).toBeGreaterThan(a.score);
    expect(["not_ready", "needs_clarification", "ready_to_plan"]).toContain(
      a.band,
    );
  });

  it("returns zero for empty gap list", () => {
    const empty = scoreReadiness([]);
    expect(empty.score).toBe(0);
    expect(empty.band).toBe("not_ready");
    expect(empty.open_labels).toEqual([]);
  });
});

describe("scope drift", () => {
  it("detects added features between baseline and revision", () => {
    const baseline = analyzeRequest("Build a website with a contact form.");
    const revised = analyzeRequest(
      "Build a website with a contact form and an admin dashboard.",
    );
    const report = compareAnalyses(baseline, revised);
    expect(report.summary.added).toBeGreaterThan(0);
    expect(
      report.items.some(
        (i) => i.kind === "added" && /dashboard/i.test(i.after?.title ?? ""),
      ),
    ).toBe(true);
    expect(report.readiness_after.score).toBeGreaterThanOrEqual(0);
  });

  it("marks unchanged shared claims", () => {
    const a = analyzeRequest("Build a website with a contact form.");
    const b = analyzeRequest("Build a website with a contact form.");
    const report = compareAnalyses(a, b);
    expect(report.summary.unchanged).toBeGreaterThan(0);
    expect(report.summary.added).toBe(0);
  });
});

describe("reply reconciliation", () => {
  it("rejects vague answers", () => {
    const analysis = analyzeRequest("Build a website ASAP.");
    const timelineQ = analysis.questions.find((q) => q.category === "timeline");
    expect(timelineQ).toBeTruthy();
    const result = applyReply({
      analysis,
      answers: [{ question_id: timelineQ!.id, answer_text: "soon" }],
    });
    expect(result.applied[0]?.ok).toBe(false);
    expect(result.applied[0]?.reason).toMatch(/vague/i);
  });

  it("rejects budget answer for timeline question", () => {
    const analysis = analyzeRequest("Build a website ASAP.");
    const timelineQ = analysis.questions.find((q) => q.category === "timeline");
    const result = applyReply({
      analysis,
      answers: [{ question_id: timelineQ!.id, answer_text: "$5000 only" }],
    });
    expect(result.applied[0]?.ok).toBe(false);
    expect(result.applied[0]?.reason).toMatch(/incompatible/i);
  });

  it("rejects empty and unknown question answers", () => {
    const analysis = analyzeRequest("Build a website ASAP.");
    const timelineQ = analysis.questions.find((q) => q.category === "timeline");
    const empty = applyReply({
      analysis,
      answers: [{ question_id: timelineQ!.id, answer_text: "   " }],
    });
    expect(empty.applied[0]?.ok).toBe(false);
    expect(empty.applied[0]?.reason).toMatch(/empty/i);

    const unknown = applyReply({
      analysis,
      answers: [{ question_id: "q-does-not-exist", answer_text: "By March 1" }],
    });
    expect(unknown.applied[0]?.ok).toBe(false);
    expect(unknown.applied[0]?.reason).toMatch(/unknown/i);
  });

  it("accepts concrete timeline answer and re-analyses", () => {
    const analysis = analyzeRequest("Build a website ASAP.");
    const timelineQ = analysis.questions.find((q) => q.category === "timeline");
    const result = applyReply({
      analysis,
      answers: [
        {
          question_id: timelineQ!.id,
          answer_text: "Launch by March 15 2026",
        },
      ],
    });
    expect(result.applied[0]?.ok).toBe(true);
    // Original request stays immutable; replies are evidence only.
    expect(result.analysis.original_request).toBe(analysis.original_request);
    expect(result.analysis.original_request).not.toContain("Client Follow-Up");
    expect(result.analysis.reply_evidence).toBeTruthy();
    const replyReq = result.analysis.requirements.find(
      (r) => r.provenance === "client_reply" && r.source_quote,
    );
    if (replyReq?.source_start != null) {
      const corpus = evidenceCorpus(result.analysis);
      expect(
        corpus.slice(replyReq.source_start, replyReq.source_end ?? undefined),
      ).toContain(replyReq.source_quote.slice(0, 8));
    }
    const timelines = result.analysis.requirements.filter(
      (r) => r.category === "timeline" && r.status !== "missing",
    );
    expect(timelines.length).toBeGreaterThan(0);
  });

  it("chooseConflictSide marks chosen_by_user not client evidence", () => {
    const analysis = analyzeRequest(
      "Build a website. Launch by December 10. Deliver by December 25.",
    );
    expect(analysis.conflicts.length).toBeGreaterThan(0);
    const c = analysis.conflicts[0]!;
    const next = chooseConflictSide(analysis, c.id, 0);
    const updated = next.conflicts.find((x) => x.id === c.id)!;
    expect(updated.resolution).toBe("chosen_by_user");
    expect(updated.chosen_side_index).toBe(0);
    const chosenId = c.sides[0]!.requirement_id;
    const req = next.requirements.find((r) => r.id === chosenId);
    expect(req?.provenance).toBe("manual");
    expect(req?.status).toBe("unclear");
  });

  it("chooseConflictSide ignores invalid side index", () => {
    const analysis = analyzeRequest(
      "Build a website. Launch by December 10. Deliver by December 25.",
    );
    const c = analysis.conflicts[0]!;
    const next = chooseConflictSide(analysis, c.id, 99);
    expect(next.conflicts.find((x) => x.id === c.id)?.resolution).toBe("open");
  });

  it("retains verified quotes from successive replies at their corpus offsets", () => {
    const original = analyzeRequest("Build a website with a contact form.");
    const first = applyReply({ analysis: original, answers: [], reply_text: "The budget is $5000." });
    const second = applyReply({ analysis: first.analysis, answers: [], reply_text: "Deliver by March 15." });
    const corpus = evidenceCorpus(second.analysis);
    const replies = second.analysis.requirements.filter((row) => row.provenance === "client_reply");
    expect(second.analysis.original_request).toBe(original.original_request);
    expect(replies.map((row) => row.category)).toEqual(expect.arrayContaining(["budget", "timeline"]));
    for (const row of replies) {
      expect(corpus.slice(row.source_start!, row.source_end!)).toBe(row.source_quote);
    }
  });
});
