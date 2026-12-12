/**
 * Surface meaningful clauses with no linked requirement or commercial evidence.
 */

import type { CommercialReport } from "@/core/commercial/evaluate";
import type { CoverageReport, CoverageSpan, Requirement } from "@/core/domain";
export type { CoverageReport, CoverageSpan } from "@/core/domain";

const FILLER =
  /^(please|thanks|thank you|hi|hello|hey|regards|best|cheers|ok|okay)\.?$/i;

function isMeaningful(text: string): boolean {
  const t = text.trim();
  if (t.length < 12) return false;
  if (FILLER.test(t)) return false;
  // Prefer clauses with a content word (letter run ≥ 3)
  if (!/[a-zA-Z]{3,}/.test(t)) return false;
  return true;
}

/** Split source into clause-like spans on sentence / list boundaries. */
export function segmentMeaningfulClauses(source: string): Array<{
  start: number;
  end: number;
  text: string;
}> {
  const out: Array<{ start: number; end: number; text: string }> = [];
  const re = /[^.!?;\n]+[.!?;\n]?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const raw = m[0];
    const lead = raw.search(/\S/);
    if (lead < 0) continue;
    const trail = raw.search(/\s*$/);
    const start = m.index + lead;
    const end = m.index + (trail >= 0 ? trail : raw.length);
    const text = source.slice(start, end).trim();
    if (!isMeaningful(text)) continue;
    out.push({ start, end: start + text.length, text });
  }
  return out;
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function buildCoverageLedger(
  source: string,
  requirements: Requirement[],
  commercial?: CommercialReport,
): CoverageReport {
  const clauses = segmentMeaningfulClauses(source);
  const evidence = requirements.filter(
    (r) =>
      r.source_quote &&
      r.source_start != null &&
      r.source_end != null &&
      r.status !== "missing",
  );

  const spans: CoverageSpan[] = clauses.map((c) => {
    const related = evidence.filter(
      (r) =>
        r.source_start != null &&
        r.source_end != null &&
        (overlaps(c.start, c.end, r.source_start, r.source_end) ||
          r.evidence_spans?.some((span) =>
            overlaps(c.start, c.end, span.start, span.end),
          )),
    );
    // Count quoted commercial clauses as reviewed without adding them to
    // the scope ledger or sending them for another model extraction.
    const terms =
      commercial?.items
        .filter((term) =>
          term.evidence.some(
            (hit) =>
              hit.start != null &&
              hit.end != null &&
              overlaps(c.start, c.end, hit.start, hit.end),
          ),
        )
        .map((term) => term.id) ?? [];
    return {
      start: c.start,
      end: c.end,
      text: c.text,
      covered: related.length > 0 || terms.length > 0,
      ...(terms.length ? { related_term_ids: terms } : {}),
      related_requirement_ids: related.map((r) => r.id),
    };
  });

  const unused = spans.filter((s) => !s.covered);
  const total = spans.reduce((n, s) => n + (s.end - s.start), 0);
  const covered = spans
    .filter((s) => s.covered)
    .reduce((n, s) => n + (s.end - s.start), 0);

  return {
    spans,
    covered_chars: covered,
    total_meaningful_chars: total,
    coverage_ratio: total === 0 ? 1 : Math.round((covered / total) * 100) / 100,
    unused,
  };
}
