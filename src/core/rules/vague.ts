import { VAGUE_TERMS } from "./lexicon";
import type { AmbiguityHit } from "@/core/domain";
import { verifyExactQuote } from "@/core/evidence/verify-quote";

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Detect vague terms with exact source spans.
 * Does not force the whole parent requirement Unclear (clause-split rule).
 */
export function detectVagueTerms(source: string): AmbiguityHit[] {
  const hits: AmbiguityHit[] = [];
  const seen = new Set<string>();

  // Longer phrases first
  const sorted = [...VAGUE_TERMS].sort((a, b) => b.term.length - a.term.length);

  for (const entry of sorted) {
    const re = new RegExp(`\\b${escapeRegExp(entry.term)}\\b`, "gi");
    let match: RegExpExecArray | null;
    while ((match = re.exec(source)) !== null) {
      const quote = match[0];
      const key = `${match.index}:${quote.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const verified = verifyExactQuote(source, quote);
      if (!verified.ok) continue;

      // Measurable exception: ASAP / quickly / fast followed by a concrete window
      const after = source.slice(verified.span.end, verified.span.end + 40);
      if (
        /asap|quickly|soon|fast/i.test(entry.term) &&
        /\bwithin\b|\bin\s+\d|\bby\s+[A-Z0-9]/i.test(after)
      ) {
        continue;
      }

      hits.push({
        id: `amb-${hits.length + 1}`,
        term: entry.term,
        quote: verified.span.quote,
        start: verified.span.start,
        end: verified.span.end,
        explanation: entry.explanation,
        clarification: entry.clarification,
        priority: entry.priority,
      });
    }
  }

  return hits;
}
