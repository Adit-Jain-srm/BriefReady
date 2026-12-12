import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildAcceptanceCriteria,
  buildWorkPack,
  canonicalizeConfirmedScope,
  hashCanonical,
} from "@/core";
import { runExport } from "@/server/usecases/export";

const analysis = analyzeRequest(
  "Build a website with a contact form and an admin dashboard by March 15.",
);

describe("export use-case", () => {
  it("renders plain text with a stable scope fingerprint", async () => {
    const snapshotHash = hashCanonical(canonicalizeConfirmedScope(analysis));
    const confirmedAcceptance = buildAcceptanceCriteria(analysis).map(
      (criterion) => ({ ...criterion, status: "confirmed" as const }),
    );
    const outcome = await runExport({
      format: "txt",
      analysis,
      snapshotHash,
      acceptance: confirmedAcceptance,
      workPack: buildWorkPack(analysis),
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toContain("text/plain");
    const text = new TextDecoder().decode(outcome.data);
    expect(text).toContain("BriefReady Project Brief");
    expect(text).toContain(`Scope fingerprint: ${snapshotHash}`);
    if (confirmedAcceptance.length > 0) {
      expect(text).toContain("Acceptance criteria");
    }
    if (buildWorkPack(analysis).tasks.length > 0) {
      expect(text).toContain("Work pack");
    }
  });

  it("strips invented acceptance and work-pack content", async () => {
    const outcome = await runExport({
      format: "txt",
      analysis,
      acceptance: [
        {
          id: "fake",
          title: "Blockchain module",
          description: "Ship a blockchain ledger",
          status: "confirmed",
          requirement_ids: ["req-does-not-exist"],
          evidence_quotes: ["totally invented quote"],
        },
        {
          id: "proposed-only",
          title: "Still proposed",
          description: "Should not export while proposed",
          status: "proposed",
          requirement_ids: analysis.requirements
            .filter((r) => r.status === "confirmed")
            .slice(0, 1)
            .map((r) => r.id),
          evidence_quotes: analysis.requirements
            .filter((r) => r.status === "confirmed")
            .slice(0, 1)
            .map((r) => r.source_quote),
        },
      ],
      workPack: {
        tasks: [
          {
            id: "task-fake",
            title: "Ship blockchain",
            requirement_ids: ["req-does-not-exist"],
            evidence_quotes: ["no evidence"],
          },
        ],
      },
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const text = new TextDecoder().decode(outcome.data);
    expect(text).not.toContain("blockchain");
    expect(text).not.toContain("Ship a blockchain");
    expect(text).not.toContain("Still proposed");
  });

  it("renders a DOCX package without inventing a fingerprint", async () => {
    const outcome = await runExport({ format: "docx", analysis });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toContain("wordprocessingml.document");
    expect(Array.from(outcome.data.slice(0, 2))).toEqual([0x50, 0x4b]);
    expect(outcome.data.byteLength).toBeGreaterThan(1_000);
    expect(outcome.fingerprint).toBe("");
  });

  it("derives export wording from the ledger for selected planning rows", async () => {
    const criteria = buildAcceptanceCriteria(analysis);
    const pack = buildWorkPack(analysis);
    expect(criteria.length).toBeGreaterThan(0);
    const outcome = await runExport({
      format: "txt", analysis,
      acceptance: criteria.map((row) => ({ ...row, status: "confirmed", description: "Unverified extra scope" })),
      workPack: { tasks: pack.tasks.map((row) => ({ ...row, title: "Unverified extra scope" })) },
    });
    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    const text = new TextDecoder().decode(outcome.data);
    expect(text).toContain(criteria[0]!.description);
    expect(text).not.toContain("Unverified extra scope");
  });

  it("renders a PDF document", async () => {
    const outcome = await runExport({ format: "pdf", analysis });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(outcome.data.slice(0, 5))).toBe("%PDF-");
    expect(outcome.data.byteLength).toBeGreaterThan(1_000);
  });

  it("rejects a mismatched snapshot fingerprint", async () => {
    const outcome = await runExport({
      format: "txt",
      analysis,
      snapshotHash: "not-the-real-hash",
    });
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.status).toBe(400);
  });
});
