import { describe, it, expect } from "vitest";
import { evaluateCommercial, MAX_ANSWER } from "@/core/commercial/evaluate";
import { openTerms } from "@/core/commercial/summary";
import { analysisResultSchema } from "@/core/domain/schemas";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { runReply } from "@/server/usecases/reply";
import { assembleEvidence } from "@/core/evidence/sources";
import { runCompose } from "@/server/usecases/compose";
import { runExport } from "@/server/usecases/export";
import { buildExportDocument } from "@/core/export/document";
import { applyReply } from "@/core/reply/apply";
import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";
import { initialState, reducer } from "@/components/workspace/workspace-state";
import { createEmptyDraft, draftV2Schema } from "@/lib/storage";

const input =
  "We need a website with a contact form. Deposit 20%. Deposit 30%. Unlimited revisions.";
const analysis = analyzeRequest(input);
const answer = (id: string, answer_text: string) => ({
  question_id: "commercial-" + id,
  answer_text,
});

describe("commercial review workflow", () => {
  it("derives current terms on analysis, hydration and server validation", () => {
    expect(analysis.commercial).toEqual(evaluateCommercial(analysis));
    const draft = {
      ...createEmptyDraft(),
      request: input,
      result: { ...analysis, commercial: undefined },
    };
    expect(draftV2Schema.parse(draft).result?.commercial).toEqual(
      analysis.commercial,
    );
    const fake = {
      ...analysis,
      commercial: { items: [], open: 0, stated: 9 },
      commercial_answers: { payment: "maybe" },
    };
    expect(analysisResultSchema.parse(fake).commercial).toEqual(
      analysis.commercial,
    );
    expect(
      analysisResultSchema.safeParse({
        ...analysis,
        commercial_answers: { ownership: "x".repeat(MAX_ANSWER + 1) },
      }).success,
    ).toBe(false);
  });

  it("applies only specific answers to open questions, preserving the project ledger and the conflict history", async () => {
    const response = await runReply({
      analysis,
      answers: [
        answer("deposit", "40%"),
        answer("revisions", "Two rounds"),
        answer("maintenance", "TBD"),
        answer("unknown", "yes"),
      ],
    });
    if (!response.ok || !("applied" in response.result))
      throw Error("reply rejected");
    expect(response.result.applied.map((a) => a.ok)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    const result = response.result.analysis;
    expect(result.commercial_answers).toEqual({
      deposit: "40%",
      revisions: "Two rounds",
    });
    expect(result.commercial.open).toBe(7);
    expect(
      result.commercial.items.find((t) => t.id === "deposit")?.evidence,
    ).toMatchObject([
      { quote: "40%", source: "Client answer" },
      { quote: "Deposit 30%.", previous: true },
      { quote: "Deposit 20%.", previous: true },
    ]);
    expect(result.original_request).toBe(input);
    expect(result.reply_evidence).toBeUndefined();
    expect(result.readiness).toEqual(analysis.readiness);
    expect(result.questions).toEqual(analysis.questions);
    expect(canonicalizeConfirmedScope(result)).toEqual(
      canonicalizeConfirmedScope(analysis),
    );
    const persisted = draftV2Schema.parse({
      ...createEmptyDraft(),
      request: input,
      result,
    });
    expect(persisted.result?.commercial).toEqual(result.commercial);
    const again = applyReply({
      analysis: result,
      answers: [answer("deposit", "50%")],
    });
    expect(again.applied[0].ok).toBe(false);
    expect(again.analysis.commercial_answers?.deposit).toBe("40%");
  });

  it("accepts intentional no-deposit and unlimited terms but keeps the exposure visible", () => {
    const result = applyReply({
      analysis,
      answers: [
        answer("deposit", "No deposit."),
        answer("revisions", "Unlimited revisions."),
      ],
    });
    expect(
      result.analysis.commercial.items.filter((t) => t.caution),
    ).toHaveLength(2);
    expect(result.analysis.commercial.stated).toBe(2);
  });

  it("keeps commercial decisions through mixed answers and later project re-analysis", () => {
    const budget = analysis.questions.find((q) => q.category === "budget")!;
    const result = applyReply({
      analysis,
      answers: [
        answer("ownership", "Client on final payment."),
        { question_id: budget.id, answer_text: "Budget $4200." },
      ],
    });
    expect(result.applied.every((a) => a.ok)).toBe(true);
    expect(result.analysis.reply_evidence).not.toContain(
      "Client on final payment.",
    );
    expect(
      result.analysis.requirements.some(
        (r) =>
          r.category === "budget" &&
          r.status === "confirmed" &&
          r.source_quote === "$4200",
      ),
    ).toBe(true);
    const later = applyReply({
      analysis: result.analysis,
      answers: [],
      reply_text: "Invoices due net 15.",
    });
    expect(later.analysis.commercial_answers?.ownership).toBe(
      "Client on final payment.",
    );
    expect(
      later.analysis.commercial.items.find((t) => t.id === "payment"),
    ).toMatchObject({
      status: "Stated",
      evidence: [{ source: "Client reply", quote: "Invoices due net 15." }],
    });
  });

  it("retains decisions on refresh only when the evidence is identical", () => {
    const current = applyReply({
      analysis,
      answers: [answer("deposit", "25%")],
    }).analysis;
    const state = { ...initialState(), request: input, result: current };
    const refreshed = reducer(state, {
      type: "SET_RESULT",
      result: analysis,
      refresh: true,
    });
    expect(refreshed.result?.commercial_answers?.deposit).toBe("25%");
    expect(refreshed.result?.commercial.open).toBe(8);
    const request = "A revised website project. Deposit TBD.";
    const changed = reducer(
      { ...state, request },
      { type: "SET_RESULT", result: analyzeRequest(request), refresh: true },
    );
    expect(changed.result?.commercial_answers).toBeUndefined();
    expect(changed.result?.commercial.open).toBe(9);
  });

  it("retains multi-source evidence until a client resolves the conflicting commercial term", async () => {
    const { text, pages } = assembleEvidence("Build a website. Net 30.", [
      {
        id: "offer",
        kind: "pdf",
        name: "terms.pdf",
        pages: [{ page: 3, text: "Net 15. Two revision rounds." }],
      },
      {
        id: "chat",
        kind: "image",
        name: "followup.png",
        pages: [{ page: 1, text: "No ongoing maintenance.", confidence: 95 }],
      },
    ]);
    const multi = analyzeRequest(text, { sourcePages: pages });
    expect(multi.commercial.items[0]).toMatchObject({
      id: "payment",
      status: "Conflict",
    });
    const response = await runReply({
      analysis: multi,
      answers: [answer("payment", "Net 21")],
    });
    if (!response.ok) throw Error(response.error);
    const result = response.result.analysis;
    expect(result.commercial.open).toBe(6);
    expect(result.source_pages).toEqual(pages);
    const payment = result.commercial.items.find(
      (term) => term.id === "payment",
    )!;
    expect(payment.status).toBe("Stated");
    expect(payment.evidence[0].source).toBe("Client answer");
    expect(
      payment.evidence.find((hit) => hit.source.includes("terms.pdf")),
    ).toMatchObject({ previous: true, quote: "Net 15." });
    const exported = await runExport({ analysis: result, format: "txt" });
    if (!exported.ok) throw Error(exported.error);
    const output = new TextDecoder().decode(exported.data);
    expect(output).toContain("Net 21");
    expect(output).toContain("terms.pdf · p. 3");
    expect(output).toContain("followup.png · OCR");
  });

  it("keeps signatures and planning state for commercial-only decisions", () => {
    const state = {
      ...initialState(),
      result: analysis,
      snapshot: { hash: "123", createdAt: "now", claimKeys: ["website"] },
      checklistDone: { first: true },
      replyAnswers: {
        "commercial-deposit": "25%",
        "commercial-ownership": "TBD",
      },
    };
    const next = applyReply({ analysis, answers: [answer("deposit", "25%")] });
    const updated = reducer(state, {
      type: "SET_COMMERCIAL",
      result: next.analysis,
    });
    expect(updated.replyAnswers).toEqual({ "commercial-ownership": "TBD" });
    expect(updated.snapshot).toEqual(state.snapshot);
    expect(updated.checklistDone).toEqual(state.checklistDone);
    expect(updated.result?.commercial.open).toBe(8);
  });

  it("composes selected, still-open questions once in risk order without leaking internal impact notes", () => {
    const questions = openTerms(analysis.commercial).slice(0, 3);
    const ids = questions.map((q) => q.question_id);
    const response = runCompose({
      analysis,
      question_ids: [...ids].reverse().concat(ids),
    });
    if (!response.ok) throw Error(response.error);
    expect(response.message.question_ids).toEqual(ids);
    for (const q of questions) {
      expect(response.message.body).toContain(q.question);
      expect(response.message.body).not.toContain(q.impact);
    }
    const updated = applyReply({
      analysis,
      answers: [answer("deposit", "30%")],
    });
    const after = runCompose({ analysis: updated.analysis, question_ids: ids });
    if (!after.ok) throw Error(after.error);
    expect(after.message.body).not.toContain(questions[0].question);
    expect(runCompose({ analysis, question_ids: ["commercial-fake"] }).ok).toBe(
      false,
    );
  });

  it("exports a distinct review without trusting posted results or adding terms to scope", async () => {
    const { analysis: updated } = applyReply({
      analysis,
      answers: [answer("deposit", "45%")],
    });
    const doc = buildExportDocument(updated);
    expect(doc.children.find((s) => s.id === "commercial")?.heading).toContain(
      "8 open",
    );
    expect(
      JSON.stringify(doc.children.find((s) => s.id === "confirmed-scope")),
    ).not.toContain("45%");
    const response = await runExport({
      format: "txt",
      analysis: {
        ...updated,
        commercial: { items: [{ title: "Invented clause" }], open: 0 },
      },
    });
    if (!response.ok) throw Error(response.error);
    const text = new TextDecoder().decode(response.data);
    expect(text).toContain("Commercial review");
    expect(text).toContain("45%");
    expect(text).toContain("Cancellation (Missing)");
    expect(text).toContain("Are unlimited revisions intentional");
    expect(text).not.toContain("Invented clause");
  });
});
