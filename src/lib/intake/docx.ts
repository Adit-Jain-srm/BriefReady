import { unzipSync } from "fflate";
import { MAX_PAGES } from "@/core/evidence/sources";

const MAIN = "word/document.xml";
const MAX_XML = 8 * 1024 * 1024;

// Extract only the main WordprocessingML part. Never load remote images,
// macros or relationships. Text runs in one paragraph are contiguous.
export function readDocx(data: Uint8Array) {
  const files = unzipSync(data, {
    filter: (entry) => {
      if (entry.name !== MAIN) return false;
      if (entry.originalSize > MAX_XML)
        throw new Error("The Word document is too large to read.");
      return true;
    },
  });
  if (!files[MAIN] || files[MAIN].length > MAX_XML)
    throw new Error("Missing Word document text.");
  const xml = new TextDecoder().decode(files[MAIN]);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml))
    throw new Error("Unsupported Word document markup.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (
    doc.querySelector("parsererror") ||
    doc.documentElement.localName !== "document"
  )
    throw new Error("Invalid Word document.");
  const ns = doc.documentElement.namespaceURI;
  const pages = [""];
  let renderedBreak = false;
  const addBreak = () => {
    if (pages.length >= MAX_PAGES)
      throw new Error(`Limit documents to ${MAX_PAGES} pages.`);
    pages.push("");
  };
  // An explicit page break and Word's cached render marker can coincide.
  for (const el of Array.from(doc.getElementsByTagNameNS(ns, "*"))) {
    const value = el.getAttributeNS(ns, "val");
    switch (el.localName) {
      case "t":
        pages[pages.length - 1] += el.textContent ?? "";
        if (el.textContent?.trim()) renderedBreak = false;
        break;
      case "p":
      case "cr":
        pages[pages.length - 1] += "\n";
        break;
      case "tab":
        pages[pages.length - 1] += "\t";
        break;
      case "pageBreakBefore":
        if (value !== "0" && value !== "false" && pages.at(-1)?.trim())
          addBreak();
        break;
      case "lastRenderedPageBreak":
        if (!renderedBreak && pages.at(-1)?.trim()) addBreak();
        break;
      case "br":
        if (el.getAttributeNS(ns, "type") === "page") {
          addBreak();
          renderedBreak = true;
        } else pages[pages.length - 1] += "\n";
    }
  }
  return pages.map((text, i) => ({ page: i + 1, text: text.trim() }));
}
