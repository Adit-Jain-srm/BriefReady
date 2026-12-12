import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { analysisResultSchema, intakeSchema } from "@/core/domain/schemas";
import { assembleEvidence, type EvidenceFile } from "@/core/evidence/sources";
import { citations, evidenceIndex } from "@/core/evidence/citations";
import { evidenceCorpus } from "@/core/evidence/corpus";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { runAnalyze } from "@/server/usecases/analyze";
import { runReply } from "@/server/usecases/reply";
import { runExport } from "@/server/usecases/export";
import { buildExportDocument } from "@/core/export/document";
import {
  initialState,
  reducer,
  isAnalysisStale,
} from "@/components/workspace/workspace-state";
import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";

function source(id: string, ...pages: string[]): EvidenceFile {
  return {
    id,
    name: id + ".pdf",
    kind: "pdf",
    pages: pages.map((text, i) => ({ page: i + 1, text })),
  };
}
async function analyze(...sources: EvidenceFile[]) {
  const response = await runAnalyze({ sources });
  if (!response.ok) throw new Error(response.error);
  return response.result;
}
beforeEach(() => vi.stubEnv("BRIEFREADY_FORCE_RULES", "1"));
afterEach(() => vi.unstubAllEnvs());

describe("document-backed decisions", () => {
  it("keeps exact UTF-16 coordinates on repeated text without leaking filenames into claims", async () => {
    const first = source(
      "offer",
      "📑 Build a website.",
      "We need a contact form.",
    );
    first.name = "Budget $8500.pdf";
    const result = await analyze(
      first,
      source("chat", "Include a contact form."),
    );
    expect(result.original_request).not.toContain("8500");
    const row = result.requirements.find(
      (r) => r.claim_key === "feature:contact-form",
    )!;
    expect(row.status).toBe("confirmed");
    const refs = citations(row, result.source_pages);
    expect(refs.map((r) => r.label)).toEqual([
      "Budget $8500.pdf · p. 2",
      "chat.pdf · p. 1",
    ]);
    for (const { span } of refs)
      expect(result.original_request.slice(span.start, span.end)).toBe(
        "contact form",
      );
    expect(result.coverage.unused).toHaveLength(0);
    const corrupt = structuredClone(result);
    corrupt.requirements.find((r) => r.id === row.id)!.evidence_spans![1]
      .start++;
    expect(analysisResultSchema.safeParse(corrupt).success).toBe(false);
  });
  it("rejects quotes crossing page boundaries, even when a model proposes them", () => {
    const { text, pages } = assembleEvidence("Build a website.", [
      source("terms", "Use a contact", "form for payment."),
    ]);
    const result = analyzeRequest(text, {
      sourcePages: pages,
      azureProposal: {
        candidates: [
          {
            source_quote: "contact\n\nform",
            category: "feature",
            title: "Contact form",
            proposed_status: "confirmed",
            explanation: "claimed",
          },
        ],
      },
    });
    expect(
      result.requirements.some((r) => r.source_quote.includes("\n\n")),
    ).toBe(false);
  });
  it("keeps both sides of feature, deadline and price disputes out of confirmed scope", async () => {
    const result = await analyze(
      source(
        "first",
        "Need an admin dashboard. Launch by May 12. Budget is $2000.",
      ),
      source(
        "second",
        "No admin dashboard. Launch by June 20. Budget is $3000.",
      ),
    );
    expect(result.conflicts.map((c) => c.family).sort()).toEqual([
      "budget",
      "feature:dashboard",
      "timeline",
    ]);
    for (const conflict of result.conflicts) {
      expect(conflict.sides.map((s) => s.status)).toEqual([
        "unclear",
        "unclear",
      ]);
      expect(conflict.resolution).toBe("open");
    }
    expect(
      result.checklist.filter((r) => r.status === "confirmed"),
    ).toHaveLength(0);
    expect(result.brief.filter((s) => s.status === "confirmed")).toHaveLength(
      0,
    );
  });
  it("normalizes equivalent amounts but preserves currency disagreements", async () => {
    const same = await analyze(
      source("one", "Budget $5k."),
      source("two", "Budget USD 5,000."),
    );
    expect(
      same.requirements.find((r) => r.category === "budget")?.evidence_spans,
    ).toHaveLength(2);
    expect(same.conflicts).toHaveLength(0);
    const different = await analyze(
      source("one", "Budget USD 5000."),
      source("two", "Budget INR 5000."),
    );
    expect(different.conflicts.map((c) => c.family)).toEqual(["budget"]);
  });
  it("only replaces the revised decision, preserves audit history and exports exact locations", async () => {
    const result = await analyze(
      source("base", "Budget $3000. Include a contact form."),
      source("revision", "Revised budget is $5200."),
    );
    const [old, current] = result.requirements.filter(
      (r) => r.category === "budget",
    );
    expect(old).toMatchObject({
      status: "superseded",
      superseded_by: current.id,
    });
    expect(current.status).toBe("confirmed");
    expect(result.conflicts).toEqual([]);
    expect(
      result.requirements.find((r) => r.claim_key === "feature:contact-form")
        ?.status,
    ).toBe("confirmed");
    expect(JSON.stringify(canonicalizeConfirmedScope(result))).not.toContain(
      "3000",
    );
    expect(result.brief.some((s) => s.body.includes("3000"))).toBe(false);
    const txt = await runExport({ analysis: result, format: "txt" });
    expect(txt.ok).toBe(true);
    if (txt.ok)
      expect(new TextDecoder().decode(txt.data)).toContain(
        "[superseded] · base.pdf · p. 1",
      );
    expect(JSON.stringify(buildExportDocument(result))).toContain(
      "[confirmed] · revision.pdf · p. 1",
    );
  });
  it("supports explicit source revisions without promoting tentative evidence", async () => {
    const old = source("old", "Include a contact form. We need 3 pages.");
    const next = {
      ...source("new", "No contact form. We need 5 pages."),
      revision: true,
    };
    const result = await analyze(old, next);
    expect(
      result.requirements.filter((r) => r.status === "superseded"),
    ).toHaveLength(2);
    expect(
      result.requirements.find((r) => r.status === "excluded")?.claim_key,
    ).toEqual("feature:contact-form");
    next.pages[0].confidence = 32;
    const uncertain = await analyze(old, next);
    expect(uncertain.requirements.some((r) => r.status === "superseded")).toBe(
      false,
    );
    expect(uncertain.conflicts).toHaveLength(2);
  });
  it("retains file positions and response provenance through follow-up analysis", async () => {
    const analysis = await analyze(
      source("first", "Please build a website.", "Include a contact form."),
    );
    const response = await runReply({
      analysis,
      reply_text: "The client budget is $3700.",
    });
    expect(response.ok).toBe(true);
    if (!response.ok) return;
    const next = response.result.analysis;
    expect(next.original_request).toBe(analysis.original_request);
    expect(next.source_pages?.slice(0, 2)).toEqual(analysis.source_pages);
    expect(next.source_pages?.at(-1)?.kind).toBe("reply");
    expect(
      next.requirements.find((r) => r.category === "budget")?.provenance,
    ).toBe("client_reply");
    expect(
      evidenceIndex(next)
        .map((e) => e.location)
        .join(" "),
    ).toContain("Client replies");
    for (const r of next.requirements)
      for (const span of r.evidence_spans ?? [])
        expect(evidenceCorpus(next).slice(span.start, span.end)).toBe(
          span.quote,
        );
  });
  it("clears file-derived state when sources change, even if text is identical", async () => {
    const file = source("first", "Include a contact form.");
    const result = await analyze(file);
    const state = reducer(
      { ...initialState(), sources: [file] },
      { type: "SET_RESULT", result },
    );
    expect(isAnalysisStale(state)).toBe(false);
    expect(
      isAnalysisStale({
        ...state,
        sources: [{ ...file, name: "second.docx" }],
      }),
    ).toBe(true);
    const cleared = reducer(state, { type: "SET_SOURCES", sources: [] });
    expect(cleared.result).toBeNull();
    expect(cleared.protectBaseline).toBe("");
  });
  it("extracts the destination in explicit value changes and negative revisions", async () => {
    const result = await analyze(
      source(
        "base",
        "Budget ₹50,000. Include a contact form. Launch by July 20.",
      ),
      source(
        "followup",
        "We changed the budget from ₹50,000 to ₹62,000. The contact form is no longer needed. Launch is now July 31.",
      ),
    );
    expect(result.conflicts).toEqual([]);
    expect(
      result.requirements
        .filter((r) => r.status === "superseded")
        .map((r) => r.category)
        .sort(),
    ).toEqual(["budget", "feature", "timeline"]);
    expect(
      result.requirements
        .filter((r) => r.status === "confirmed")
        .map((r) => r.source_quote),
    ).toEqual(["₹62,000", "July 31"]);
    expect(
      result.requirements.find((r) => r.status === "excluded")?.title,
    ).toBe("Contact form");
  });
  it("limits inputs and prevents ambiguous document identities and page order", () => {
    const file = source("first", "Build a website");
    expect(intakeSchema.safeParse({ sources: [file, file] }).success).toBe(
      false,
    );
    expect(
      intakeSchema.safeParse({
        sources: [{ ...file, pages: [...file.pages, ...file.pages] }],
      }).success,
    ).toBe(false);
    expect(
      intakeSchema.safeParse({
        sources: [file, source("tooLong", "a".repeat(60000))],
      }).success,
    ).toBe(false);
  });
});

describe("cross-source regression cases", () => {
  it("does not sign a document heading as an acceptance agreement", async () => {
    const result = await analyze(
      source(
        "review",
        "Client feedback and sign-off notes from the project review\nLaunch by June 20.",
      ),
    );
    expect(
      result.requirements.find((r) => r.category === "acceptance")?.status,
    ).toBe("unclear");
    expect(canonicalizeConfirmedScope(result)).not.toContain("sign-off");
    const specific = await analyze(
      source("terms", "Final sign-off from the marketing lead."),
    );
    expect(
      specific.requirements.find((r) => r.category === "acceptance")?.status,
    ).toBe("confirmed");
  });
  it("does not export an unresolved exclusion a second time under a provider alias", () => {
    const { text, pages } = assembleEvidence("", [
      source("pdf", "Include an admin dashboard."),
      source("word", "No admin dashboard."),
    ]);
    const result = analyzeRequest(text, {
      sourcePages: pages,
      azureOk: true,
      azureProposal: {
        candidates: [
          {
            title: "Admin dashboard included",
            category: "feature",
            source_quote: "No admin dashboard.",
            proposed_status: "excluded",
            polarity: "exclude",
            explanation: "Excluded by client.",
          },
        ],
      },
    });
    expect(result.conflicts.map((c) => c.family)).toEqual([
      "feature:dashboard",
    ]);
    expect(result.requirements.filter((r) => r.status === "excluded")).toEqual(
      [],
    );
    expect(result.checklist.filter((r) => r.status === "confirmed")).toEqual(
      [],
    );
  });
  it("keeps negation and original offsets when document text wraps", async () => {
    const result = await analyze(
      source("pdf", "Include a contact\nform. No\nadmin dashboard."),
      source("docx", "Include a contact form."),
    );
    const contact = result.requirements.find(
      (r) => r.claim_key === "feature:contact-form",
    )!;
    expect(contact.evidence_spans?.map((s) => s.quote)).toEqual([
      "contact\nform",
      "contact form",
    ]);
    expect(
      result.requirements.find((r) => r.claim_key === "feature:dashboard")
        ?.status,
    ).toBe("excluded");
    expect(
      evidenceIndex(result).some((e) =>
        e.quote.includes("No\nadmin dashboard"),
      ),
    ).toBe(true);
  });
  it("does not treat a website update as authority to override a disputed price", async () => {
    const result = await analyze(
      source("base", "Budget is $4000."),
      source("next", "Please update the website for $5500."),
    );
    expect(result.conflicts.map((c) => c.family)).toEqual(["budget"]);
    expect(
      result.requirements.filter((r) => r.status === "superseded"),
    ).toHaveLength(0);
  });
  it("keeps the losing side of an explicit deadline revision in history", async () => {
    const result = await analyze(
      source("initial", "Launch by June 10."),
      source("later", "Move the deadline from June 10 to June 20."),
    );
    const rows = result.requirements.filter((r) => r.category === "timeline");
    expect(rows.map((r) => [r.source_quote, r.status])).toEqual([
      ["by June 10", "superseded"],
      ["June 20", "confirmed"],
    ]);
  });
});
