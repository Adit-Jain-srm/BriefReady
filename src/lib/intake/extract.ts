import {
  MAX_FILE_BYTES,
  MAX_PAGES,
  MAX_EVIDENCE_CHARS,
  type EvidenceFile,
  type ExtractedPage,
} from "@/core/evidence/sources";
import { createReader, imageCanvas } from "./vision";

async function readPdf(
  file: File,
  reader: ReturnType<typeof createReader>,
  signal: AbortSignal,
  report: (label: string) => void,
) {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/intake/pdf.worker.min.mjs";
  signal.throwIfAborted();
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  const task = pdf.getDocument({
    data,
    useWasm: false,
    useWorkerFetch: false,
    maxImageSize: 32_000_000,
  });
  const abort = () => {
    void task.destroy();
  };
  signal.addEventListener("abort", abort, { once: true });
  try {
    const document = await task.promise;
    signal.throwIfAborted();
    if (document.numPages > MAX_PAGES)
      throw new Error(`Limit documents to ${MAX_PAGES} pages.`);
    const pages: ExtractedPage[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      signal.throwIfAborted();
      report(`Reading page ${number} of ${document.numPages}…`);
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str + (item.hasEOL ? "\n" : "");
      }
      text = text.trim();
      // A selectable header can sit above an otherwise scanned page.
      const ops = await page.getOperatorList();
      const hasScan = ops.fnArray.some((op, i) => {
        if (op === pdf.OPS.paintInlineImageXObject) return true;
        if (op !== pdf.OPS.paintImageXObject) return false;
        const [, width, height] = ops.argsArray[i];
        return !text || !width || !height || (width >= 240 && height >= 80);
      });
      if (!text || hasScan) {
        const unit = page.getViewport({ scale: 1 });
        const scale = Math.min(
          2.5,
          Math.sqrt(12_000_000 / (unit.width * unit.height)),
          6000 / Math.max(unit.width, unit.height),
        );
        const viewport = page.getViewport({ scale });
        const canvas = window.document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas, viewport }).promise;
        const scan = await reader.recognize(canvas, number);
        // Preserve native text verbatim and add only new OCR lines. Comparing
        // lengths alone silently loses one of the sources on mixed pages.
        const compact = (s: string) =>
          s.trim().toLowerCase().replace(/\s+/g, " ");
        const native = new Set(text.split("\n").map(compact));
        const added = scan.text
          .split("\n")
          .filter((line) => line.trim() && !native.has(compact(line)));
        pages.push(
          added.length
            ? {
                ...scan,
                ...(text ? { ocr_start: text.length + 1 } : {}),
                text: [text, ...added].filter(Boolean).join("\n"),
              }
            : { text, page: number },
        );
      } else pages.push({ page: number, text });
      page.cleanup();
      if (pages.reduce((n, p) => n + p.text.length, 0) > MAX_EVIDENCE_CHARS)
        throw new Error("Document exceeds the combined text limit.");
    }
    return pages;
  } finally {
    signal.removeEventListener("abort", abort);
    if (!signal.aborted) await task.destroy();
  }
}

export async function extractFile(
  file: File,
  signal: AbortSignal,
  report: (label: string) => void,
) {
  if (!file.size || file.size > MAX_FILE_BYTES)
    throw new Error("Choose a non-empty file up to 12 MB.");
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const header = String.fromCharCode(...signature);
  const reader = createReader(signal, report);
  try {
    signal.throwIfAborted();
    let kind: EvidenceFile["kind"];
    let pages: ExtractedPage[];
    if (header.startsWith("%PDF-")) {
      kind = "pdf";
      pages = await readPdf(file, reader, signal, report);
    } else if (
      header.startsWith("PK\u0003\u0004") &&
      /\.docx$/i.test(file.name)
    ) {
      kind = "docx";
      const { readDocx } = await import("./docx");
      pages = readDocx(new Uint8Array(await file.arrayBuffer()));
    } else if (
      header.startsWith("\x89PNG\r\n\x1a\n") ||
      header.startsWith("\xff\xd8\xff") ||
      (header.startsWith("RIFF") && header.endsWith("WEBP"))
    ) {
      kind = "image";
      pages = [await reader.recognize(await imageCanvas(file), 1)];
    } else throw new Error("Use a PDF, DOCX, PNG, JPEG or WebP file.");
    const empty = pages.filter((p) => !p.text.trim()).map((p) => p.page);
    pages = pages.filter((p) => p.text.trim());
    if (!pages.length)
      throw new Error(
        "No readable text found. Try a clearer image or a text document.",
      );
    const source: EvidenceFile = {
      id: crypto.randomUUID(),
      kind,
      name: file.name,
      pages,
    };
    return { source, empty };
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error("Unlock this PDF before adding it.");
    throw error;
  } finally {
    reader.close();
  }
}
