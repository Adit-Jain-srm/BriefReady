/**
 * Safe open-vocabulary rules fallback.
 * Extracts unfamiliar items from coordinated "include X, Y and Z" lists
 * with exact source spans — rules-only resilience when lexicon misses them.
 */

import type { CandidateRequirement } from "@/core/domain";
import { budgetRe } from "@/core/evidence/sources";
import { DELIVERABLE_PATTERNS, FEATURE_PATTERNS } from "./lexicon";
import { verifyExactQuote } from "@/core/evidence/verify-quote";

const COORD_LIST =
  /\b(?:include|including|with|add|adding|features?(?:\s*(?:include|:))?|needs?|need|requires?|must\s+have)\s+([^.!?\n;]{3,160})/gi;

const STOP =
  /^(a|an|the|and|or|also|just|only|simple|modern|basic|nice|good|some|any|our|your|their|this|that|to|for|of|in|on|at|by|from|into|as|be|is|are|will|can|should|please)$/i;

/** Form-field tokens that appear inside "(name, email, message)" — not features. */
const FIELD_TOKEN =
  /^(name|email|e-mail|message|phone|address|subject|password|username|title|body|file|files|company|website)$/i;

const KNOWN_FEATURE_RES = [...FEATURE_PATTERNS, ...DELIVERABLE_PATTERNS].map(
  (f) => f.pattern,
);

function alreadyKnownFeature(phrase: string): boolean {
  return KNOWN_FEATURE_RES.some((re) => {
    const flags = re.flags.includes("g") ? re.flags.replace("g", "") : re.flags;
    return new RegExp(re.source, flags).test(phrase);
  });
}

function isNegatedCue(source: string, matchIndex: number): boolean {
  const before = source.slice(Math.max(0, matchIndex - 28), matchIndex);
  return /\b(do\s+not|don't|dont|does\s+not|without|excluding|exclude|never)\b/i.test(
    before,
  );
}

function splitCoordinatedItems(chunk: string): string[] {
  // Strip parenthetical enumerations so "(name, email, message)" never splits.
  const withoutParens = chunk.replace(/\([^)]*\)/g, " ");
  const cleaned = withoutParens
    .replace(
      /\b(by|before|after|within|under|for(?!\s+launch\s+and\b)|with a budget|asap)\b.*$/i,
      "",
    )
    .trim();

  return cleaned
    .split(/\s*(?:,(?!\d)|\band\b|\bor\b)\s*/i)
    .map((p) => p.replace(/^[\s\-–—:]+|[\s\.]+$/g, "").trim())
    .filter((p) => {
      if (p.length < 3 || p.length > 60) return false;
      if (budgetRe.test(p) || STOP.test(p) || FIELD_TOKEN.test(p)) return false;
      // Broken spans from bad splits: "message) that emails…"
      if (/^[)\]]/.test(p) || /\(/.test(p) || /\)/.test(p)) return false;
      return true;
    });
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
    const negated = isNegatedCue(source, m.index);
    const items = splitCoordinatedItems(listChunk);
    for (const item of items) {
      if (alreadyKnownFeature(item)) continue;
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
        proposed_status: negated ? "excluded" : "confirmed",
        source_quote: verified.span.quote,
        explanation: negated
          ? "Open-vocabulary exclusion from a negated include/with list (rules fallback)."
          : "Open-vocabulary extraction from coordinated include/with list (rules fallback).",
        missing_details: negated
          ? []
          : ["Confirm scope and acceptance criteria for this item"],
        provenance: "rules",
        polarity: negated ? "exclude" : "include",
        claim_key: key,
        intent: "feature",
      });
    }
  }

  return out;
}
