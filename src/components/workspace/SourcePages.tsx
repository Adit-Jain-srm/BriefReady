import { useState } from "react";
import type { Requirement } from "@/core/domain";
import { citations } from "@/core/evidence/citations";
import { pageLabel, type SourcePage } from "@/core/evidence/sources";
import { EvidencePane } from "./EvidencePane";

export function SourcePages({
  pages,
  text,
  active,
}: {
  pages: SourcePage[];
  text: string;
  active: Requirement | null;
}) {
  const [selected, setSelected] = useState(0);
  const references = active ? citations(active, pages) : [];
  const options = references.length
    ? references
    : pages.map((page) => ({ page, label: pageLabel(page), span: null }));
  const index = selected < options.length ? selected : 0;
  const { page, span, label } = options[index];
  const highlight =
    span && text.slice(span.start, span.end) === span.quote
      ? { start: span.start - page.start, end: span.end - page.start }
      : null;
  return (
    <div className="border-x border-line">
      <div className="space-y-1 border-y border-line bg-paper px-4 py-3">
        {options.length > 1 ? (
          <label className="block">
            <span className="text-xs font-bold">
              {references.length ? "Matching excerpts" : "Source pages"} ·{" "}
              {index + 1} of {options.length}
            </span>
            <select
              aria-label={
                references.length ? "Matching excerpts" : "Source pages"
              }
              value={index}
              onChange={(e) => setSelected(Number(e.target.value))}
              className="mt-1 min-h-11 w-full border border-line bg-surface px-2 text-sm"
            >
              {options.map((option, i) => (
                <option value={i} key={i}>
                  {i + 1}. {option.label}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="text-sm font-bold [overflow-wrap:anywhere]">{label}</p>
        )}
        <p role="status" className="font-mono text-xs text-muted">
          {highlight
            ? `Characters ${highlight.start}–${highlight.end}`
            : active
              ? "No verified excerpt for this entry."
              : "Full page"}
          {page.confidence != null ? ` · OCR ${page.confidence}%` : ""}
        </p>
      </div>
      <EvidencePane
        key={index}
        text={text.slice(page.start, page.end)}
        highlight={highlight}
        className="border-0 max-h-[40svh]"
      />
    </div>
  );
}
