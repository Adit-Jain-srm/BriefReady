/** Sentence / clause window around a quote for local polarity checks. */

export function clauseAround(source: string, start: number, end: number): string {
  const before = source.slice(0, start);
  const after = source.slice(end);
  const leftBreak = Math.max(
    before.lastIndexOf("."),
    before.lastIndexOf("!"),
    before.lastIndexOf("?"),
    before.lastIndexOf("\n"),
  );
  const rightCandidates = [
    after.indexOf("."),
    after.indexOf("!"),
    after.indexOf("?"),
    after.indexOf("\n"),
  ].filter((i) => i >= 0);
  const rightRel = rightCandidates.length
    ? Math.min(...rightCandidates)
    : after.length;
  const clauseStart = leftBreak >= 0 ? leftBreak + 1 : 0;
  const clauseEnd = end + rightRel + (rightRel < after.length ? 1 : 0);
  return source.slice(clauseStart, clauseEnd).trim();
}
