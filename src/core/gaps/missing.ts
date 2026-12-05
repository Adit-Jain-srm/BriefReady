import { FEATURE_PATTERNS, GAP_CATEGORIES } from "@/core/rules/lexicon";
import type { GapRadarCell, Requirement, RequirementCategory } from "@/core/domain";

function coverageFor(
  reqs: Requirement[],
  categories: RequirementCategory[],
): GapRadarCell["coverage"] {
  const related = reqs.filter((r) => categories.includes(r.category));
  if (related.some((r) => r.status === "confirmed")) return "confirmed";
  if (related.some((r) => r.status === "excluded")) return "excluded";
  if (related.some((r) => r.status === "unclear")) return "unclear";
  return "missing";
}

/**
 * Scope Gap Radar + Missing requirement rows for uncovered categories.
 * Also expands feature-level missing_details slots.
 */
export function buildGapsAndMissing(requirements: Requirement[]): {
  gaps: GapRadarCell[];
  missing: Requirement[];
} {
  const gaps: GapRadarCell[] = GAP_CATEGORIES.map((g) => {
    const cov = coverageFor(requirements, g.covers as RequirementCategory[]);
    return {
      category: g.category,
      label: g.label,
      coverage: cov,
      note:
        cov === "confirmed"
          ? "At least one verified Confirmed item covers this area."
          : cov === "unclear"
            ? "Mentioned but unresolved."
            : cov === "excluded"
              ? "Explicitly excluded."
              : "Not mentioned in the request.",
    };
  });

  const missing: Requirement[] = [];
  let n = requirements.length;

  for (const gap of gaps) {
    if (gap.coverage !== "missing") continue;
    n += 1;
    missing.push({
      id: `req-${String(n).padStart(3, "0")}`,
      title: gap.label,
      category: gap.category,
      status: "missing",
      source_quote: "",
      source_start: null,
      source_end: null,
      explanation: gap.note,
      missing_details: [],
      provenance: "rules",
      polarity: "include",
      claim_key: `missing:${gap.category}`,
    });
  }

  // Feature slot expansion: Confirmed features still list unresolved sub-details as Missing children
  for (const req of requirements) {
    if (req.category !== "feature" || req.status === "excluded") continue;
    if (!req.missing_details.length) {
      const pattern = FEATURE_PATTERNS.find((f) => f.key === req.claim_key);
      if (pattern) req.missing_details = [...pattern.missing];
    }
  }

  return { gaps, missing };
}
