import { describe, expect, it } from "vitest";
import { assembleEvidence, type EvidenceFile } from "@/core/evidence/sources";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { applyReply, chooseConflictSide } from "@/core/reply/apply";
import { runReply } from "@/server/usecases/reply";
import { buildWorkPack } from "@/core/work-pack/build";
import { projectResult } from "@/mcp/tools";
import { createEmptyDraft, draftV2Schema } from "@/lib/storage";
import { verifiedDraft } from "@/server/projects/validate";
import { runCompare } from "@/server/usecases/compare";
import { runAnalyze } from "@/server/usecases/analyze";
import { initialState, reducer } from "@/components/workspace/workspace-state";

function review(...documents: string[]) {
  const sources: EvidenceFile[] = documents.map((text, i) => ({
    kind: "pdf",
    id: "d" + i,
    name: i + ".pdf",
    pages: [{ page: 1, text }],
  }));
  const { text, pages } = assembleEvidence("", sources);
  const result = analyzeRequest(text, { sourcePages: pages });
  return { ...createEmptyDraft(), sources, result };
}

describe("decisions across revisions, saves and reanalysis", () => {
  it("also preserves a negated removal of a deliverable", () => {
    const result = analyzeRequest("Do not remove the landing page.");
    expect(result.requirements).toContainEqual(
      expect.objectContaining({
        claim_key: "deliverable:landing",
        status: "confirmed",
      }),
    );
  });

  it.each([
    "Do not remove the dashboard and do not remove the contact form.",
    "Do not remove the dashboard and include a contact form.",
  ])("keeps the intended features in text and files for %s", (instruction) => {
    const draft = review("Include a dashboard and contact form.", instruction);
    expect(verifiedDraft(draftV2Schema.parse(draft))).not.toBeNull();
    for (const result of [draft.result, analyzeRequest(instruction)]) {
      const tasks = buildWorkPack(result).tasks.map((task) => task.title);
      expect(tasks).toEqual(
        expect.arrayContaining(["Admin / dashboard", "Contact form"]),
      );
      expect(result.requirements.some((r) => r.status === "excluded")).toBe(
        false,
      );
    }
  });

  it("distinguishes a retained feature from a separate removal", () => {
    const instruction =
      "Do not remove the dashboard but remove the contact form.";
    const draft = review("Include a dashboard and contact form.", instruction);
    for (const result of [draft.result, analyzeRequest(instruction)]) {
      const tasks = buildWorkPack(result).tasks.map((task) => task.title);
      expect(tasks).toContain("Admin / dashboard");
      expect(tasks).not.toContain("Contact form");
      expect(result.requirements).toContainEqual(
        expect.objectContaining({
          claim_key: "feature:contact-form",
          status: "excluded",
        }),
      );
    }
  });

  it("retires the previously requested dashboard after an explicit removal", () => {
    const { result } = review(
      "Include a dashboard.",
      "Remove the existing dashboard.",
    );
    expect(
      result.requirements
        .filter((r) => r.claim_key === "feature:dashboard")
        .map((r) => r.status),
    ).toEqual(["superseded", "excluded"]);
    expect(buildWorkPack(result).tasks).toEqual([]);
  });

  it("preserves a conflict when a second source excludes work without revising it", () => {
    const { result } = review("Include a dashboard.", "Exclude the dashboard.");
    expect(result.conflicts.map((c) => c.family)).toContain(
      "feature:dashboard",
    );
    expect(buildWorkPack(result).tasks).toEqual([]);
  });

  it("retains both named features in a coordinated negative request", () => {
    const { result } = review(
      "Include a dashboard and contact form.",
      "Do not remove the dashboard and contact form.",
    );
    for (const claim of ["feature:dashboard", "feature:contact-form"]) {
      expect(
        result.requirements
          .filter((r) => r.claim_key === claim)
          .map((r) => r.status),
      ).toEqual(["confirmed"]);
    }
  });

  it("keeps a manual choice while settling an unrelated date conflict", () => {
    const { result } = review(
      "Include a dashboard. Launch by May 12.",
      "No dashboard. Launch by June 20.",
    );
    const dispute = result.conflicts.find(
      (c) => c.family === "feature:dashboard",
    )!;
    const analysis = chooseConflictSide(result, dispute.id, 0);
    const question = analysis.questions.find((q) => q.category === "timeline")!;
    const { analysis: updated } = applyReply({
      analysis,
      answers: [
        { question_id: question.id, answer_text: "Launch by June 20." },
      ],
    });
    expect(updated.conflicts.map((c) => [c.family, c.resolution])).toEqual([
      ["feature:dashboard", "chosen_by_user"],
    ]);
  });
  it("keeps provisional choices on reanalysis without promoting them", () => {
    const draft = review("Include a dashboard.", "No dashboard.");
    const selected = chooseConflictSide(
      draft.result,
      draft.result.conflicts[0].id,
      0,
    );
    const next = reducer(
      { ...initialState(), ...draft, result: selected },
      {
        type: "SET_RESULT",
        result: draft.result,
        refresh: true,
      },
    );
    expect(next.result?.conflicts[0].resolution).toBe("chosen_by_user");
    expect(
      next.result?.requirements.find((r) => r.provenance === "manual")?.status,
    ).toBe("unclear");
  });

  it("rejects an over-limit reply with a corrective message", async () => {
    const request = "Build a website. " + "x".repeat(19968);
    const response = await runReply({
      analysis: analyzeRequest(request),
      reply_text: "Launch by June 20.",
    });
    expect(response).toMatchObject({
      ok: false,
      status: 400,
      error: expect.stringMatching(/shorten/i),
    });
  });
  it.each([
    "Do not remove the",
    "Don't omit the",
    "Never drop the",
    "Do not remove the existing",
  ])("keeps a negated removal (%s)", (verb) => {
    const { result } = review("Include a dashboard.", verb + " dashboard.");
    const rows = result.requirements.filter(
      (r) => r.claim_key === "feature:dashboard",
    );
    expect(rows.map((r) => r.status)).toEqual(["confirmed"]);
    expect(rows[0].evidence_spans).toHaveLength(2);
    expect(buildWorkPack(result).tasks.map((t) => t.title)).toContain(
      "Admin / dashboard",
    );
  });

  it.each(["Launch moved", "Deadline has changed", "Delivery date was moved"])(
    "verifies the destination of %s",
    (subject) => {
      const { result } = review(
        "Launch by May 12.",
        subject + " from May 12 to June 20.",
      );
      const dates = result.requirements.filter(
        (r) => r.category === "timeline",
      );
      expect(dates.map((r) => r.status)).toEqual(["superseded", "confirmed"]);
      expect(dates[0].superseded_by).toBe(dates[1].id);
      expect(dates[1].source_quote).toBe("June 20");
    },
  );

  it("does not treat a question as a revision", () => {
    const { result } = review(
      "Launch by May 12.",
      "Launch moved from May 12 to June 20?",
    );
    expect(result.requirements.some((r) => r.status === "superseded")).toBe(
      false,
    );
    expect(result.conflicts.map((c) => c.family)).toContain("timeline");
  });

  it.each([
    "Launch shifted to June 20.",
    "Launch moved from May 12, 2027 to June 20, 2027.",
    "Launch moved from May 12\nto June 20.",
  ])("preserves date revision context in %s", (text) => {
    const { result } = review("Launch by May 12.", text);
    expect(
      result.requirements.find(
        (r) => r.category === "timeline" && r.status === "confirmed",
      )?.title,
    ).toContain("June 20");
  });

  it("keeps alternatives open when the replacement date is undecided", () => {
    const { result } = review(
      "Launch by May 12.",
      "Launch moved from May 12 to June 20 or June 25.",
    );
    expect(
      result.requirements
        .filter((r) => r.category === "timeline")
        .every((r) => r.status === "unclear"),
    ).toBe(true);
  });

  it("rejects unrelated but verbatim secondary citations before a private save", () => {
    const draft = review(
      "Build a website with a contact form.",
      "We need no dashboard.",
    );
    const rows = draft.result.requirements;
    const form = rows.find((r) => r.title === "Contact form")!;
    const dashboard = rows.find((r) => r.claim_key === "feature:dashboard")!;
    form.evidence_spans!.push(dashboard.evidence_spans![0]);
    expect(verifiedDraft(draftV2Schema.parse(draft))).toBeNull();
    form.evidence_spans!.pop();
    dashboard.evidence_spans!.push(form.evidence_spans![0]);
    expect(verifiedDraft(draftV2Schema.parse(draft))).toBeNull();
  });

  it("gives identical MCP and web comparisons for the same saved file chronology", async () => {
    const draft = review(
      "Build a website. Budget $5000.",
      "Revised budget $7500.",
    );
    const baseline = verifiedDraft(draftV2Schema.parse(draft))!.result!;
    const revised = baseline.original_request;
    const ui = await runCompare({ baseline, revised });
    if (!ui.ok) throw new Error(ui.error);
    const mcp = projectResult("briefready_compare", baseline, revised);
    expect(mcp.changes).toEqual([]);
    expect(mcp.summary).toEqual(ui.report.summary);
  });

  it("compares against a reviewed text baseline including client replies", async () => {
    const analysis = analyzeRequest("Build a website with a contact form.");
    const q = analysis.questions.find((q) => q.category === "timeline")!;
    const { analysis: baseline } = applyReply({
      analysis,
      answers: [
        {
          question_id: q.id,
          answer_text: "Launch by June 20.",
        },
      ],
    });
    const compared = await runCompare({
      baseline,
      revised: baseline.original_request,
    });
    if (!compared.ok) throw Error(compared.error);
    expect(compared.baseline.reply_evidence).toContain("June 20");
    expect(compared.report.items.every((i) => i.kind === "unchanged")).toBe(
      true,
    );
  });

  it("keeps client evidence, settled dates, deposit and work on repeated refresh only", async () => {
    const draft = review(
      "Build a website. Launch by May 12.",
      "Launch by June 20.",
    );
    const q = draft.result.questions.find((q) => q.category === "timeline")!;
    const { analysis: settled } = applyReply({
      analysis: draft.result,
      answers: [
        { question_id: q.id, answer_text: "Launch by June 20." },
        { question_id: "commercial-deposit", answer_text: "35%" },
      ],
    });
    const workPack = buildWorkPack(settled);
    const state = { ...initialState(), ...draft, result: settled, workPack };
    const refreshed = await runAnalyze({
      sources: draft.sources,
      replies: {
        text: settled.reply_evidence,
        decisions: settled.source_pages?.find((p) => p.kind === "reply")
          ?.decisions,
      },
    });
    if (!refreshed.ok) throw Error(refreshed.error);
    expect(refreshed.result.reply_evidence).toBe(settled.reply_evidence);
    const refresh = {
      type: "SET_RESULT" as const,
      result: refreshed.result,
      refresh: true,
    };
    const next = reducer(reducer(state, refresh), refresh);
    expect(next.result?.reply_evidence).toBe(settled.reply_evidence);
    expect(next.result?.conflicts).toEqual([]);
    expect(next.result?.commercial_answers?.deposit).toBe("35%");
    expect(next.workPack).toEqual(workPack);
    expect(verifiedDraft(draftV2Schema.parse(next))).not.toBeNull();
    const changed = reducer(state, {
      type: "SET_SOURCES",
      sources: [draft.sources[0]],
    });
    expect(changed.result).toBeNull();
  });
});
