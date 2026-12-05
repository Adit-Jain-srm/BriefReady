/**
 * Safe open-vocabulary rules fallback.
 * Extracts unfamiliar items from coordinated "include X, Y and Z" lists
 * with exact source spans — rules-only resilience when lexicon misses them.
 */

import type { CandidateRequirement } from "@/core/domain";
import { FEATURE_PATTERNS } from "./lexicon";
import { verifyExactQuote } from "@/core/evidence/verify-quote";

const COORD_LIST =
  /\b(?:include|including|with|add|adding|features?(?:\s*(?:include|:))?|needs?|need|requires?|must\s+have)\s+([^.!?\n;]{3,160})/gi;

const STOP =
  /^(a|an|the|and|or|also|just|only|simple|modern|basic|nice|good|some|any|our|your|their|this|that|to|for|of|in|on|at|by|from|into|as|be|is|are|will|can|should|please)$/i;

const KNOWN_FEATURE_RES = FEATURE_PATTERNS.map((f) => f.pattern);

function alreadyKnownFeature(phrase: string): boolean {
  return KNOWN_FEATURE_RES.some((re) => {
    const flags = re.flags.includes("g") ? re.flags.replace("g", "") : re.flags;
    return new RegExp(re.source, flags).test(phrase);
  });
}

function splitCoordinatedItems(chunk: string): string[] {
  // Drop trailing filler after the list
  const cleaned = chunk
    .replace(/\b(by|before|after|within|under|for|with a budget|asap)\b.*$/i, "")
    .trim();

  const parts = cleaned
    .split(/\s*(?:,|\band\b|\bor\b)\s*/i)
    .map((p) => p.replace(/^[\s\-–—:]+|[\s\.]+$/g, "").trim())
    .filter((p) => p.length >= 3 && p.length <= 60 && !STOP.test(p));

  return parts;
}

function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

/**
 * Produce feature candidates for list items not covered by the hard lexicon.
 */
export function extractOpenVocabCandidates(
  source: string,
): CandidateRequirement[] {
  const out: CandidateRequirement[] = [];
  const seen = new Set<string>();

  const re = new RegExp(COORD_LIST.source, COORD_LIST.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) !== null) {
    const listChunk = m[1] ?? "";
    const items = splitCoordinatedItems(listChunk);
    for (const item of items) {
      if (alreadyKnownFeature(item)) continue;
      // Prefer the exact substring occurrence nearest this match
      const verified = verifyExactQuote(source, item, {
        preferNear: m.index,
      });
      if (!verified.ok) continue;

      const key = `feature:open:${slug(item)}`;
      if (seen.has(key)) continue;
      seen.add(key);

      out.push({
        title: item.replace(/\b\w/g, (c) => c.toUpperCase()),
        category: "feature",
        proposed_status: "confirmed",
        source_quote: verified.span.quote,
        explanation:
          "Open-vocabulary extraction from coordinated include/with list (rules fallback).",
        missing_details: ["Confirm scope and acceptance criteria for this item"],
        provenance: "rules",
        polarity: "include",
        claim_key: key,
        intent: "feature",
      });
    }
  }

  return out;
}
