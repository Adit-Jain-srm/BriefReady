import type { AnalysisResult, Requirement, SourceSpan } from "@/core/domain";
import { evidenceCorpus } from "./corpus";
import {
  joinWrappedLines,
  sourceAt,
  pageLabel,
  type SourcePage,
} from "./sources";

export function citations(row: Requirement, pages: SourcePage[] | undefined) {
  return (row.evidence_spans ?? []).flatMap((span) => {
    const page = sourceAt(pages, span.start, span.end);
    return page ? [{ span, page, label: pageLabel(page) }] : [];
  });
}

// Show enough context for quotes such as "dashboard" to include a negation.
// Always slice from the original corpus, including the client reply separator.
export function excerpt(text: string, span: SourceSpan, page: SourcePage) {
  const left = text.slice(Math.max(page.start, span.start - 90), span.start);
  const length =
    joinWrappedLines(left + span.quote)
      .slice(0, left.length)
      .split(/[\n!?;]|\.\s/)
      .at(-1)?.length ?? 0;
  const prefix = left.slice(left.length - length);
  const suffix = text
    .slice(span.end, Math.min(page.end, span.end + 90))
    .split(/(?<=[.!?;])(?:\s|$)|\n/)[0];
  return (prefix + text.slice(span.start, span.end) + suffix).trim();
}

export function evidenceAppendix(analysis: AnalysisResult) {
  const references = evidenceIndex(analysis);
  return references.length
    ? "\n\nSource evidence\n" +
        references.map((ref) => `${ref.location} — “${ref.quote}”`).join("\n")
    : "";
}

export function evidenceIndex(analysis: AnalysisResult) {
  if (!analysis.source_pages) return [];
  const text = evidenceCorpus(analysis);
  return analysis.requirements.flatMap((row) =>
    citations(row, analysis.source_pages).map(({ span, page, label }) => ({
      id: row.id,
      status: row.status,
      location: `${row.title} [${row.status}] · ${label} · chars ${span.start - page.start}–${span.end - page.start}`,
      quote: excerpt(text, span, page),
    })),
  );
}
