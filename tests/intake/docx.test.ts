// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { strToU8, zipSync } from "fflate";
import { readDocx } from "@/lib/intake/docx";
import { extractFile } from "@/lib/intake/extract";
import {
  setCeremonyRequest,
  takeCeremonyIntake,
  loadDraft,
  saveDraft,
  createEmptyDraft,
} from "@/lib/storage";

function zip(content: string) {
  return zipSync({
    "word/document.xml": strToU8(
      `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${content}</w:body></w:document>`,
    ),
    "unused.bin": strToU8("Not evidence"),
  });
}
describe("local Word intake", () => {
  it("joins styled runs and separates page breaks and table text, preserving the original page numbers", () => {
    const xml = `<w:p><w:r><w:t>Contact </w:t></w:r><w:r><w:t>form &amp; blog</w:t></w:r></w:p>
      <w:p><w:r><w:br w:type="page"/><w:lastRenderedPageBreak/><w:t>Budget</w:t><w:tab/><w:t>$5000.</w:t></w:r></w:p>
      <w:tbl><w:tr><w:tc><w:p><w:r><w:lastRenderedPageBreak/><w:t>No checkout.</w:t></w:r></w:p></w:tc></w:tr></w:tbl>`;
    expect(readDocx(zip(xml))).toEqual([
      { page: 1, text: "Contact form & blog" },
      { page: 2, text: "Budget\t$5000." },
      { page: 3, text: "No checkout." },
    ]);
  });
  it("rejects invalid documents and oversized inputs", async () => {
    expect(() => readDocx(zip("<w:p>"))).toThrow();
    expect(() => readDocx(zipSync({ "other.xml": strToU8("x") }))).toThrow(
      "Missing Word",
    );
    await expect(
      extractFile(
        { size: 13 * 1024 * 1024 } as File,
        new AbortController().signal,
        () => {},
      ),
    ).rejects.toThrow("12 MB");
  });
  it("hands off a file-only project once and preserves the extracted draft without binary data", () => {
    const sources = [
      {
        id: "test",
        name: "scope.docx",
        kind: "docx" as const,
        pages: [{ page: 3, text: "No checkout." }],
      },
    ];
    expect(setCeremonyRequest("", sources)).toBe(true);
    expect(takeCeremonyIntake()).toMatchObject({ request: "", sources });
    expect(takeCeremonyIntake()).toBeNull();
    expect(saveDraft({ ...createEmptyDraft(), sources })).toEqual({ ok: true });
    expect(loadDraft()?.sources).toEqual(sources);
  });
});
