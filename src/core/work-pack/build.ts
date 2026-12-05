/**
 * Build an implementation work pack from confirmed, quoted scope only.
 */

import type { AnalysisResult, Requirement } from "@/core/domain";

export interface WorkTask {
  id: string;
  title: string;
  requirement_ids: string[];
  evidence_quotes: string[];
}

export interface WorkPack {
  tasks: WorkTask[];
}

const TASK_CATEGORIES = new Set<Requirement["category"]>([
  "deliverable",
  "feature",
  "pages",
]);

export function buildWorkPack(analysis: AnalysisResult): WorkPack {
  const tasks = analysis.requirements
    .filter(
      (requirement) =>
        requirement.status === "confirmed" &&
        requirement.polarity === "include" &&
        TASK_CATEGORIES.has(requirement.category) &&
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
      id: `task-${String(index + 1).padStart(3, "0")}`,
      title: requirement.title,
      requirement_ids: [requirement.id],
      evidence_quotes: [requirement.source_quote],
    }));

  return { tasks };
}
