/**
 * Safeguard 2 — Semantic consistency.
 * Safeguard 4 — Uncertainty defaults to Unclear.
 */

import { HEDGE_PATTERNS, NEGATION_PATTERNS } from "@/core/rules/lexicon";
import type { CandidateRequirement, RequirementStatus } from "@/core/domain";
import { clauseAround } from "./clause";

export { clauseAround } from "./clause";

export function hasHedge(text: string): boolean {
  return HEDGE_PATTERNS.some((re) => re.test(text));
}

// Read the nearest removal verb. Each "do not remove" starts a new list.
export function featureRemoval(prefix: string) {
  const actions = prefix.matchAll(
    /\b(?:(not|never|don['’]t|mustn['’]t)\s+)?(remove|drop|omit|exclude)\s+/gi,
  );
  const removal = Array.from(actions).at(-1);
  if (!removal) return;
  const list = prefix.slice(removal.index + removal[0].length);
  if (
    /[;.!?\n]|\b(?:no|not|without|but|instead|add|include|keep|retain|build)\b/i.test(
      list,
    )
  )
    return;
  if (
    !/(?:^|(?:,|\b(?:and|or))\s+)(?:(?:the|our|this|a|an)\s+)?(?:(?:existing|current)\s+)?$/i.test(
      list,
    )
  )
    return;
  if (removal[1]) return "keep";
  // An exclusion in a second source can disagree without revising the first.
  return removal[2].toLowerCase() === "exclude" ? "exclude" : "remove";
}

export function isLocallyNegated(
  clause: string,
  quote: string,
  isFeature = false,
): boolean {
  const idx = clause.toLowerCase().indexOf(quote.toLowerCase());
  if (idx === -1) {
    return NEGATION_PATTERNS.some((re) => re.test(clause));
  }
  if (isFeature && /^(?:\s+(?:gateway|integration|module|feature))?\s+(?:(?:is|are|will be)\s+)?(?:not\s+(?:included|needed|required|in scope|part of)|excluded|out of scope)\b/i.test(clause.slice(idx + quote.length))) return true;
  const removal = featureRemoval(clause.slice(0, idx));
  if (removal === "keep") return false;
  if (isFeature && removal) return true;
  const windowStart = Math.max(0, idx - 48);
  const prefix = clause.slice(windowStart, idx);
  const butIdx = Math.max(
    prefix.toLowerCase().lastIndexOf(" but "),
    prefix.toLowerCase().lastIndexOf(" however "),
    prefix.toLowerCase().lastIndexOf(" except "),
  );
  const scan = (butIdx >= 0 ? prefix.slice(butIdx) : prefix)
    .split(/\band\s+(?=(?:include|add|keep|retain|build)\b)/i)
    .at(-1)!;
  return NEGATION_PATTERNS.some((re) => re.test(scan));
}

export interface SemanticDecision {
  status: RequirementStatus;
  polarity: "include" | "exclude";
  reason: string;
  demoted: boolean;
}

export function applySemanticChecks(
  source: string,
  candidate: CandidateRequirement,
  span: { start: number; end: number; quote: string },
): SemanticDecision {
  const clause = clauseAround(source, span.start, span.end);
  const proposed = candidate.proposed_status;
  const polarity = candidate.polarity ?? "include";

  if (proposed === "missing") {
    return {
      status: "missing",
      polarity,
      reason: candidate.explanation || "Not mentioned in the request.",
      demoted: false,
    };
  }

  const negated = isLocallyNegated(
    clause,
    span.quote,
    candidate.category === "feature",
  );
  if (negated || polarity === "exclude") {
    return {
      status: "excluded",
      polarity: "exclude",
      reason: "Client language indicates this is excluded or not required.",
      demoted: proposed === "confirmed",
    };
  }

  if (hasHedge(clause)) {
    return {
      status: "unclear",
      polarity: "include",
      reason: "Hedging language makes this requirement uncertain.",
      demoted: proposed === "confirmed",
    };
  }

  if (proposed === "unclear") {
    return {
      status: "unclear",
      polarity: "include",
      reason: candidate.explanation || "Marked unclear pending clarification.",
      demoted: false,
    };
  }

  if (proposed === "excluded") {
    return {
      status: "excluded",
      polarity: "exclude",
      reason: candidate.explanation || "Explicitly excluded.",
      demoted: false,
    };
  }

  if (proposed === "confirmed") {
    return {
      status: "confirmed",
      polarity: "include",
      reason: candidate.explanation || "Explicitly stated in the request.",
      demoted: false,
    };
  }

  return {
    status: "unclear",
    polarity: "include",
    reason: "Evidence is insufficient for a Confirmed classification.",
    demoted: true,
  };
}

/**
 * Conflict on canonical field family (timeline / budget / pages / claim prefix),
 * not on distinct value slugs.
 */
export function conflictFamily(claimKey: string): string {
  const parts = claimKey.split(":");
  const head = parts[0] ?? claimKey;
  if (head === "timeline" || head === "budget" || head === "pages") {
    return head;
  }
  // feature:open:email must NOT collapse to feature:open — that falsely
  // pits every open-vocab include against every open-vocab exclude.
  if (parts[1] === "open" && parts.length >= 3) {
    return `${parts[0]}:open:${parts[2]}`;
  }
  // feature:contact-form → feature:contact-form (entity-level)
  if (parts.length >= 2) return `${parts[0]}:${parts[1]}`;
  return head;
}

export function findConflictKeys(
  items: Array<{
    claim_key: string;
    status: RequirementStatus;
    title: string;
    polarity: string;
  }>,
): Set<string> {
  const conflicts = new Set<string>();
  const byFamily = new Map<string, typeof items>();

  for (const item of items) {
    if (item.status !== "confirmed" && item.status !== "excluded") continue;
    const family = conflictFamily(item.claim_key);
    const list = byFamily.get(family) ?? [];
    list.push(item);
    byFamily.set(family, list);
  }

  for (const [family, list] of byFamily) {
    const includes = list.filter(
      (i) => i.polarity === "include" && i.status === "confirmed",
    );
    const excludes = list.filter(
      (i) => i.polarity === "exclude" || i.status === "excluded",
    );

    if (includes.length && excludes.length) {
      for (const i of list) conflicts.add(i.claim_key);
      continue;
    }

    const singleValued =
      family === "timeline" || family === "budget" || family === "pages";
    if (singleValued) {
      const titles = new Set(includes.map((i) => i.title.toLowerCase().trim()));
      if (titles.size > 1) {
        for (const i of includes) conflicts.add(i.claim_key);
      }
    }
  }

  return conflicts;
}
