/**
 * Safeguard 1 — Exact evidence verification.
 * Confirmed / Unclear items must have a verbatim source_quote with validated offsets.
 * Wave 1: whole-word boundaries + ambiguous short-repeat handling.
 */

import type { SourceSpan } from "@/core/domain";

export type QuoteVerifyResult =
  | { ok: true; span: SourceSpan }
  | { ok: false; reason: string };

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[A-Za-z0-9_]/.test(ch);
}

function hasWordBoundaries(source: string, start: number, end: number): boolean {
  const before = start > 0 ? source[start - 1] : undefined;
  const after = end < source.length ? source[end] : undefined;
  return !isWordChar(before) && !isWordChar(after);
}

/** Find all exact (case-sensitive) occurrences of quote in source. */
export function findExactOccurrences(
  source: string,
  quote: string,
): SourceSpan[] {
  if (!quote) return [];
  const out: SourceSpan[] = [];
  let from = 0;
  while (from <= source.length) {
    const start = source.indexOf(quote, from);
    if (start === -1) break;
    const end = start + quote.length;
    out.push({ start, end, quote });
    from = start + 1;
  }
  return out;
}

/**
 * Locate `quote` as an exact substring of `source` with validated offsets.
 * Prefers whole-word matches. Rejects ambiguous short quotes (< 12 chars)
 * when multiple whole-word occurrences exist without a unique clause hint.
 */
export function verifyExactQuote(
  source: string,
  quote: string,
  options?: { preferNear?: number },
): QuoteVerifyResult {
  const trimmed = quote.trim();
  if (!trimmed) {
    return { ok: false, reason: "empty quote" };
  }

  let candidates = findExactOccurrences(source, trimmed);
  if (candidates.length === 0) {
    // Fall back to raw quote (untrimmed) if different
    if (quote !== trimmed) {
      candidates = findExactOccurrences(source, quote);
    }
    if (candidates.length === 0) {
      return { ok: false, reason: "quote not found in source" };
    }
  }

  const bounded = candidates.filter((c) =>
    hasWordBoundaries(source, c.start, c.end),
  );
  const singleToken = !/\s/.test(trimmed);
  // Single-token quotes must be whole-word; bare substrings of larger words are rejected.
  if (singleToken && bounded.length === 0) {
    return { ok: false, reason: "quote is not a whole-word match" };
  }
  const pool = bounded.length > 0 ? bounded : candidates;

  if (pool.length === 1) {
    const span = pool[0]!;
    const exact = source.slice(span.start, span.end);
    if (exact !== span.quote) {
      return { ok: false, reason: "quote/offset mismatch" };
    }
    return { ok: true, span: { ...span, quote: exact } };
  }

  // Multiple occurrences
  if (typeof options?.preferNear === "number") {
    const near = options.preferNear;
    let best = pool[0]!;
    let bestDist = Math.abs(best.start - near);
    for (const c of pool) {
      const d = Math.abs(c.start - near);
      if (d < bestDist) {
        best = c;
        bestDist = d;
      }
    }
    const exact = source.slice(best.start, best.end);
    return { ok: true, span: { start: best.start, end: best.end, quote: exact } };
  }

  // Short ambiguous quotes cannot Confirm identity
  if (trimmed.length < 12) {
    return {
      ok: false,
      reason: "ambiguous short quote (multiple occurrences)",
    };
  }

  // Longer quotes: take first whole-word (or first) match deterministically
  const span = pool[0]!;
  const exact = source.slice(span.start, span.end);
  return { ok: true, span: { ...span, quote: exact } };
}

export function verifyOffsets(
  source: string,
  start: number,
  end: number,
  expectedQuote?: string,
): QuoteVerifyResult {
  if (!Number.isInteger(start) || !Number.isInteger(end)) {
    return { ok: false, reason: "offsets must be integers" };
  }
  if (start < 0 || end > source.length || start >= end) {
    return { ok: false, reason: "offsets outside source" };
  }
  const exact = source.slice(start, end);
  if (expectedQuote !== undefined && exact !== expectedQuote) {
    return { ok: false, reason: "quote/offset mismatch" };
  }
  return { ok: true, span: { start, end, quote: exact } };
}

export function assertMissingHasNoQuote(quote: string): boolean {
  return quote.trim().length === 0;
}
