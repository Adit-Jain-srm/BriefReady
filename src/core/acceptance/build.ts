/**
 * Evidence-backed acceptance proposals derived from confirmed scope.
 */

import type { AnalysisResult, Requirement } from "@/core/domain";

export type AcceptanceCriterionStatus =
  | "proposed"
  | "confirmed"
  | "rejected";

export interface AcceptanceCriterion {
  id: string;
  title: string;
  description: string;
  status: AcceptanceCriterionStatus;
  requirement_ids: string[];
  evidence_quotes: string[];
}

const ACCEPTANCE_SOURCE_CATEGORIES = new Set<Requirement["category"]>([
  "deliverable",
  "feature",
]);

export function buildAcceptanceCriteria(
  analysis: AnalysisResult,
): AcceptanceCriterion[] {
  return analysis.requirements
    .filter(
      (requirement) =>
        requirement.status === "confirmed" &&
        requirement.polarity === "include" &&
        ACCEPTANCE_SOURCE_CATEGORIES.has(requirement.category) &&
        requirement.intent !== "current_state" &&
        requirement.intent !== "preference" &&
        requirement.source_quote.trim().length > 0,
    )
    .sort(
      (a, b) =>
        a.claim_key.localeCompare(b.claim_key) ||
        a.title.localeCompare(b.title),
    )
    .map((requirement, index) => ({
      id: `acceptance-${String(index + 1).padStart(3, "0")}`,
      title: requirement.title,
      description: `Verify delivery of: ${requirement.title}.`,
      status: "proposed" as const,
      requirement_ids: [requirement.id],
      evidence_quotes: [requirement.source_quote],
    }));
}
