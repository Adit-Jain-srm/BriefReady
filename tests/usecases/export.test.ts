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
    const outcome = await runExport({
      format: "txt",
      analysis,
      snapshotHash,
      acceptance: buildAcceptanceCriteria(analysis),
      workPack: buildWorkPack(analysis),
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toContain("text/plain");
    const text = new TextDecoder().decode(outcome.data);
    expect(text).toContain("BriefReady Project Brief");
    expect(text).toContain(`Scope fingerprint: ${snapshotHash}`);
    expect(text).toContain("Acceptance criteria");
    expect(text).toContain("Work pack");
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
