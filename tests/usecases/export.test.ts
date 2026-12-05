import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildAcceptanceCriteria,
  buildWorkPack,
} from "@/core";
import { runExport } from "@/server/usecases/export";

const analysis = analyzeRequest(
  "Build a website with a contact form and an admin dashboard by March 15.",
);

describe("export use-case", () => {
  it("renders plain text with a stable scope fingerprint", async () => {
    const outcome = await runExport({
      format: "txt",
      analysis,
      snapshotHash: "scope-abc123",
      acceptance: buildAcceptanceCriteria(analysis),
      workPack: buildWorkPack(analysis),
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toContain("text/plain");
    const text = new TextDecoder().decode(outcome.data);
    expect(text).toContain("BriefReady Project Brief");
    expect(text).toContain("Scope fingerprint: scope-abc123");
    expect(text).toContain("Acceptance criteria");
    expect(text).toContain("Work pack");
  });

  it("renders a DOCX package", async () => {
    const outcome = await runExport({ format: "docx", analysis });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toContain("wordprocessingml.document");
    expect(Array.from(outcome.data.slice(0, 2))).toEqual([0x50, 0x4b]);
    expect(outcome.data.byteLength).toBeGreaterThan(1_000);
  });

  it("renders a PDF document", async () => {
    const outcome = await runExport({ format: "pdf", analysis });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.contentType).toBe("application/pdf");
    expect(new TextDecoder().decode(outcome.data.slice(0, 5))).toBe("%PDF-");
    expect(outcome.data.byteLength).toBeGreaterThan(1_000);
  });
});
