import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  buildAcceptanceCriteria,
  buildExportDocument,
  buildWorkPack,
} from "@/core";

describe("export document builder", () => {
  it("builds a structured AST with optional planning artifacts", () => {
    const analysis = analyzeRequest(
      "Build a website with a contact form by March 15.",
    );
    const acceptance = buildAcceptanceCriteria(analysis);
    const workPack = buildWorkPack(analysis);
    const document = buildExportDocument(analysis, {
      snapshotHash: "abc123",
      acceptance,
      workPack,
    });

    expect(document.type).toBe("document");
    expect(document.version).toBe(1);
    expect(document.metadata.snapshot_hash).toBe("abc123");
    expect(document.children.map((section) => section.id)).toEqual(
      expect.arrayContaining([
        "confirmed-scope",
        "clarifications",
        "acceptance",
        "work-pack",
      ]),
    );
    expect(
      document.children.every(
        (section) =>
          section.type === "section" && section.children.length > 0,
      ),
    ).toBe(true);
  });

  it("uses null for an omitted snapshot hash", () => {
    const document = buildExportDocument(
      analyzeRequest("Build a website."),
    );
    expect(document.metadata.snapshot_hash).toBeNull();
    expect(
      document.children.some((section) => section.id === "acceptance"),
    ).toBe(false);
  });
});
