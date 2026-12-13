/**
 * Stable representation of confirmed scope for hashing and drift snapshots.
 * Browser-safe — no Node APIs. Server hashing lives in ./hash-node.ts.
 */

import type { AnalysisResult, Requirement } from "@/core/domain";

interface CanonicalRequirement {
  claim_key: string;
  category: Requirement["category"];
  title: string;
  polarity: Requirement["polarity"];
  source_quote: string;
  intent: Requirement["intent"] | null;
}

function compareRequirements(
  left: CanonicalRequirement,
  right: CanonicalRequirement,
): number {
  return (
    left.claim_key.localeCompare(right.claim_key) ||
    left.category.localeCompare(right.category) ||
    left.title.localeCompare(right.title) ||
    left.polarity.localeCompare(right.polarity) ||
    left.source_quote.localeCompare(right.source_quote)
  );
}

/**
 * Serialize confirmed requirements without volatile IDs, offsets, or metadata.
 */
export function canonicalizeConfirmedScope(
  analysis: AnalysisResult | null,
): string {
  const confirmed: CanonicalRequirement[] = (analysis?.requirements ?? [])
    .filter((requirement) => requirement.status === "confirmed")
    .map((requirement) => ({
      claim_key: requirement.claim_key,
      category: requirement.category,
      title: requirement.title,
      polarity: requirement.polarity,
      source_quote: requirement.source_quote,
      intent: requirement.intent ?? null,
    }))
    .sort(compareRequirements);

  return JSON.stringify(confirmed);
}
