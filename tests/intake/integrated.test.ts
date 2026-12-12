import { runCompare } from "@/server/usecases/compare";
import { describe, expect, it, vi } from "vitest";
import {
  assembleEvidence,
  type EvidenceFile,
  documentsSchema,
} from "@/core/evidence/sources";
import { analysisResultSchema } from "@/core/domain";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { applyReply } from "@/core/reply/apply";
import { evidenceIndex } from "@/core/evidence/citations";
import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";

function analyze(files: EvidenceFile[]) {
  const { text, pages } = assembleEvidence("", documentsSchema.parse(files));
  return analyzeRequest(text, { sourcePages: pages });
}

function pdf(id: string, text: string): EvidenceFile {
  return { id, name: id + ".pdf", kind: "pdf", pages: [{ page: 1, text }] };
}

describe("source and agreement review together", () => {
  it("isolates uncertain OCR from selectable evidence on the very same page", () => {
    const native = "Build a website with a contact form. Net 15.";
    const scan = "Include a dashboard. Deposit 50%.";
    const file = pdf("scan", native + "\n" + scan);
    Object.assign(file.pages[0], {
      confidence: 37,
      ocr_start: native.length + 1,
    });
    const result = analysisResultSchema.parse(analyze([file]));
    expect(
      result.requirements.find((r) => r.claim_key === "feature:contact-form")
        ?.status,
    ).toBe("confirmed");
    expect(
      result.requirements.find((r) => r.claim_key === "feature:dashboard")
        ?.status,
    ).toBe("unclear");
    const index = evidenceIndex(result);
    expect(
      index.find((e) => e.quote.includes("contact form"))?.location,
    ).not.toContain("OCR");
    expect(
      index.find((e) => e.quote.includes("dashboard"))?.location,
    ).toContain("OCR");
    expect(
      result.commercial.items.find((t) => t.id === "payment"),
    ).toMatchObject({
      status: "Stated",
      evidence: [{ source: "scan.pdf · p. 1" }],
    });
    expect(
      result.commercial.items.find((t) => t.id === "deposit"),
    ).toMatchObject({
      status: "Unclear",
      evidence: [{ source: "scan.pdf · p. 1 · OCR", lowConfidence: true }],
    });
    expect(
      analysisResultSchema.safeParse({
        ...result,
        source_pages: result.source_pages?.map((page) => ({
          ...page,
          ocr_start: 10000,
        })),
      }).success,
    ).toBe(false);
  });
  it("never fuses a trailing native negation with an unrelated image", () => {
    const file = pdf("mixed", "No\nAdmin dashboard required.");
    Object.assign(file.pages[0], { confidence: 90, ocr_start: 3 });
    const result = analyze([file]);
    expect(
      result.requirements.find((r) => r.claim_key === "feature:dashboard")
        ?.status,
    ).toBe("confirmed");
  });
  it("resolves only the disputed decision answered by the client and preserves the supporting quotes", () => {
    const result = analyze([
      pdf(
        "proposal",
        "Build a website. Budget $5000. Launch by May 12. Include a dashboard. Deposit 30%.",
      ),
      pdf(
        "followup",
        "Budget $7000. Launch by June 20. No dashboard. Deposit 40%.",
      ),
    ]);
    const budget = result.questions.find(
      (q) => q.category === "budget" && q.related_requirement_ids.length === 2,
    )!;
    expect(budget).toBeDefined();
    const reply = applyReply({
      analysis: result,
      answers: [
        { question_id: budget.id, answer_text: "The budget is $7000." },
        { question_id: "commercial-deposit", answer_text: "35%" },
      ],
    });
    expect(reply.applied.every((a) => a.ok)).toBe(true);
    const resolved = analysisResultSchema.parse(reply.analysis);
    expect(resolved.conflicts.map((c) => c.family).sort()).toEqual([
      "feature:dashboard",
      "timeline",
    ]);
    const current = resolved.requirements.find(
      (r) => r.source_quote === "$7000",
    )!;
    expect(current).toMatchObject({
      status: "confirmed",
      provenance: "client_reply",
    });
    expect(current.evidence_spans).toHaveLength(2);
    expect(
      resolved.requirements.find((r) => r.source_quote === "$5000"),
    ).toMatchObject({ status: "superseded", superseded_by: current.id });
    expect(resolved.commercial_answers?.deposit).toBe("35%");
    expect(canonicalizeConfirmedScope(resolved)).not.toContain("35%");
    const timeline = resolved.questions.find(
      (q) =>
        q.category === "timeline" && q.related_requirement_ids.length === 2,
    )!;
    const next = analysisResultSchema.parse(
      applyReply({
        analysis: resolved,
        answers: [
          { question_id: timeline.id, answer_text: "Launch by June 20." },
        ],
      }).analysis,
    );
    expect(next.conflicts.map((c) => c.family)).toEqual(["feature:dashboard"]);
    expect(
      next.requirements.find((r) => r.source_quote === "$7000")?.status,
    ).toBe("confirmed");
    expect(next.commercial_answers?.deposit).toBe("35%");
    expect(
      evidenceIndex(next).filter((e) => e.location.includes("Client replies")),
    ).toHaveLength(2);
  });
  it("does not discard either value when a client offers alternatives", () => {
    const analysis = analyze([
      pdf("proposal", "Budget $5000."),
      pdf("followup", "Budget $7000."),
    ]);
    const q = analysis.questions.find(
      (q) => q.category === "budget" && q.related_requirement_ids.length === 2,
    )!;
    const reply = applyReply({
      analysis,
      answers: [{ question_id: q.id, answer_text: "$5000 or $7000?" }],
    });
    expect(reply.applied[0].ok).toBe(false);
    expect(reply.analysis.conflicts[0].resolution).toBe("open");
  });
  it("recognizes decisions in short client messages without treating checkout as an invoice or approving unbounded support", () => {
    const analysis = analyze([
      pdf("proposal", "Include a payment gateway. Deposit 40%. Two revisions."),
      pdf(
        "chat",
        "Payment terms are net 30. Unlimited support after launch. Revised deposit 25%.",
      ),
    ]);
    expect(
      analysis.commercial.items.find((t) => t.id === "maintenance"),
    ).toMatchObject({ status: "Review", priority: 1 });
    expect(
      analysis.commercial.items.find((t) => t.id === "deposit"),
    ).toMatchObject({
      status: "Stated",
      evidence: [{ quote: "Revised deposit 25%." }, { previous: true }],
    });
    expect(
      analysis.requirements.find((r) => r.claim_key === "feature:payment")
        ?.status,
    ).toBe("confirmed");
  });
  it("compares the reviewed file baseline without reactivating superseded claims", async () => {
    vi.stubEnv("BRIEFREADY_FORCE_RULES", "1");
    try {
      const baseline = analyze([
        pdf("proposal", "Build a website. Budget $5000."),
        pdf("update", "Revised budget $7500."),
      ]);
      const response = await runCompare({
        baseline,
        revised: "Build a website. Budget $7500.",
      });
      if (!response.ok) throw Error(response.error);
      expect(response.baseline.source_pages).toEqual(baseline.source_pages);
      expect(
        response.report.items.some((item) => item.claim_key.includes("5000")),
      ).toBe(false);
      expect(
        response.report.items.find((item) => item.claim_key.includes("7500"))
          ?.kind,
      ).toBe("unchanged");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("does not turn a sign-off heading or a list of phases into an agreed milestone", () => {
    const result = analyze([
      pdf(
        "notes",
        "Client feedback and sign-off notes from the project review. Milestones to discuss.",
      ),
    ]);
    expect(
      result.commercial.items.find((t) => t.id === "milestones")?.status,
    ).toBe("Unclear");
  });
  it("counts radar evidence once without sending it back for unused-clause recovery", () => {
    const result = analyze([
      pdf(
        "terms",
        "Deposit 25%. Maintenance billed separately. Unrelated materials for an exhibition.",
      ),
      pdf("update", "Deposit 40%."),
    ]);
    expect(result.coverage.unused.map((c) => c.text)).toEqual([
      "Unrelated materials for an exhibition.",
    ]);
    expect(
      result.coverage.spans
        .filter((s) => s.text.includes("Deposit"))
        .map((s) => s.related_term_ids),
    ).toEqual([["deposit"], ["deposit"]]);
    expect(result.meta.unused_clause_count).toBe(1);
  });
  it("keeps partial deposits from satisfying the outstanding balance", () => {
    const result = analyze([
      pdf(
        "offer",
        "A 30% deposit is payable on approval. Two rounds of revisions.",
      ),
    ]);
    expect(
      result.commercial.items.find((t) => t.id === "payment")?.question,
    ).toBeTruthy();
    expect(
      result.commercial.items.find((t) => t.id === "deposit")?.status,
    ).toBe("Stated");
  });
});
