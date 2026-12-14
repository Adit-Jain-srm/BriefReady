import { z } from "zod";

export const budgetRe =
    /(?:[$₹€£]|\b(?:USD|INR|EUR|GBP))\s?\d(?:[\d,]*\d)?(?:\.\d+)?(?:\s*k\b)?|\b\d[\d,]*\s*(?:USD|INR|EUR|GBP|dollars|rupees)\b/i;

export const MAX_FILES = 8;
export const MAX_FILE_BYTES = 12 * 1024 * 1024;
export const MAX_PAGES = 60;
export const MAX_EVIDENCE_CHARS = 60_000;

const location = z.object({
  page: z.number().int().min(1).max(MAX_PAGES),
  confidence: z.number().min(0).max(100).optional(),
  /** Page-relative UTF-16 offset where a mixed PDF's appended scan starts. */
  ocr_start: z.number().int().positive().optional(),
});
export function validOcrBoundary(
  page: z.infer<typeof location> & { kind: string },
  text: string,
) {
  const split = page.ocr_start;
  return (
    split == null ||
    (page.kind === "pdf" &&
      page.confidence != null &&
      split < text.length &&
      text[split - 1] === "\n")
  );
}

const documentSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,64}$/)
      .refine((id) => id !== "paste" && id !== "reply"),
    name: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .regex(/^[^\p{Cc}\\/]+$/u),
    kind: z.enum(["pdf", "docx", "image"]),
    revision: z.boolean().optional(),
    pages: z
      .array(
        location.extend({
          text: z.string().trim().min(1).max(MAX_EVIDENCE_CHARS),
        }),
      )
      .min(1)
      .max(MAX_PAGES),
  })
  .refine(
    (file) =>
      file.pages.every((p, i) => i === 0 || p.page > file.pages[i - 1].page),
    "Pages must be in order.",
  )
  .refine(
    (file) =>
      file.pages.every((page) =>
        validOcrBoundary({ ...page, kind: file.kind }, page.text),
      ),
    "Invalid OCR boundary.",
  );
export const documentsSchema = z
  .array(documentSchema)
  .max(MAX_FILES)
  .refine(
    (files) => new Set(files.map((f) => f.id)).size === files.length,
    "Duplicate document ID.",
  )
  .refine(
    (files) => files.reduce((sum, f) => sum + f.pages.length, 0) <= MAX_PAGES,
    `Use at most ${MAX_PAGES} pages in total.`,
  );
export type EvidenceFile = z.infer<typeof documentSchema>;
export type ExtractedPage = EvidenceFile["pages"][number];

export const sourcePageSchema = location.extend({
  source_id: z.string().min(1).max(64),
  name: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[^\p{Cc}\\/]+$/u),
  kind: z.enum(["pdf", "docx", "image", "text", "reply"]),
  revision: z.boolean().optional(),
  // Re-apply only client decisions tied to an actual question and quote.
  decisions: z
    .array(
      z.object({
        start: z.number().int().nonnegative(),
        family: z.string().min(1),
      }),
    )
    .optional(),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
});
export type SourcePage = z.infer<typeof sourcePageSchema>;

export function pastePage(text: string): SourcePage {
  return {
    source_id: "paste",
    name: "Pasted request",
    kind: "text",
    page: 1,
    start: 0,
    end: text.length,
  };
}

export function hasMultiplePrices(text: string) {
  const hits = text.matchAll(new RegExp(budgetRe.source, "gi"));
  return !hits.next().done && !hits.next().done;
}

// Delimiters and filenames must never become evidence. Coordinates use JS UTF-16
// indices, matching the existing verifier and the browser's text selection.
export function assembleEvidence(request: string, files: EvidenceFile[] = []) {
  const pages: SourcePage[] = [];
  let text = request.trim();
  // A pasted conversation can contain several competing quotes. Give it
  // page coordinates so the same reconciler can retain superseded amounts.
  if (text && (files.length || hasMultiplePrices(text)))
    pages.push(pastePage(text));
  for (const { id, name, kind, revision, pages: extracted } of files) {
    for (const { text: content, ...location } of extracted) {
      if (text) text += "\n\n";
      const start = text.length;
      text += content.trim();
      pages.push({
        source_id: id,
        name,
        kind,
        revision,
        ...location,
        start,
        end: text.length,
      });
    }
  }
  return { text, pages };
}

// Keep the original offsets when a PDF or OCR line break splits a phrase.
// Never join across a page, a message boundary or an independent list item.
export function joinWrappedLines(text: string) {
  return text
    .replace(/(\d)\n(?=to\s+\w)/gi, "$1 ")
    .replace(
      /\b(no|without|not|excluding|exclude|include|remove|by|within|revised|updated|contact(?=\nforms?\b)|admin(?=\ndashboard\b)|landing(?=\npage\b)|payment(?=\ngateway\b))\n(?=\S)/gi,
      "$1 ",
    );
}

// Both regions share one physical page and coordinate system. Recognition
// and soft-wrap repair must run separately on each side of the boundary.
export function evidenceRegions(pages: SourcePage[]): SourcePage[] {
  return pages.flatMap((page) => {
    if (page.ocr_start == null) return [page];
    const split = page.start + page.ocr_start;
    return [
      { ...page, confidence: undefined, ocr_start: undefined, end: split - 1 },
      { ...page, ocr_start: undefined, start: split },
    ];
  });
}

export function sourceAt(
  pages: SourcePage[] | undefined,
  start: number,
  end: number,
) {
  const page = pages?.find(
    (p) => start >= p.start && end <= p.end && start < end,
  );
  if (page?.ocr_start == null) return page;
  if (start >= page.start + page.ocr_start)
    return { ...page, ocr_start: undefined };
  if (end > page.start + page.ocr_start - 1) return undefined;
  return { ...page, confidence: undefined, ocr_start: undefined };
}

export function pageLabel(page: SourcePage) {
  const number =
    page.kind === "pdf" || page.kind === "docx" ? ` · p. ${page.page}` : "";
  return (
    page.name +
    number +
    (page.confidence == null
      ? ""
      : page.ocr_start == null
        ? " · OCR"
        : " · text + OCR")
  );
}
