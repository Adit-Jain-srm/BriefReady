import type { AnalysisResult, Requirement } from "@/core/domain";
import { optimizeClarifications } from "@/core/clarification/optimize";
import { buildDependencyGraph } from "@/core/dependencies/graph";
import { scoreReadiness } from "@/core/readiness/score";

/** Resolve an open conflict by user choice (not client evidence). */
export function chooseConflictSide(
  analysis: AnalysisResult,
  conflictId: string,
  sideIndex: number,
): AnalysisResult {
  const conflicts = analysis.conflicts.map((c) => {
    if (c.id !== conflictId) return c;
    if (sideIndex < 0 || sideIndex >= c.sides.length) return c;
    return {
      ...c,
      resolution: "chosen_by_user" as const,
      chosen_side_index: sideIndex,
      explanation: `${c.explanation} Chosen by user (not yet client-confirmed).`,
    };
  });

  const chosen = conflicts.find((c) => c.id === conflictId);
  let requirements: Requirement[] = analysis.requirements;
  if (chosen && chosen.chosen_side_index != null) {
    const side = chosen.sides[chosen.chosen_side_index]!;
    requirements = analysis.requirements.map((r) => {
      if (!chosen.sides.some((s) => s.requirement_id === r.id)) return r;
      if (r.id === side.requirement_id) {
        // User choice is provisional — must not seed Confirmed acceptance/export.
        return {
          ...r,
          status: "unclear" as const,
          explanation: `${r.explanation} Selected by user; confirm with client.`,
          provenance: "manual" as const,
        };
      }
      return {
        ...r,
        status: "unclear" as const,
        explanation: `${r.explanation} Not selected in conflict resolution.`,
      };
    });
  }

  const next: AnalysisResult = {
    ...analysis,
    requirements,
    conflicts,
    meta: {
      ...analysis.meta,
      open_conflicts: conflicts.filter((c) => c.resolution === "open").length,
    },
  };
  // Keep readiness in sync when only a conflict side is chosen (no re-analysis).
  next.readiness = scoreReadiness(next.gaps);
  next.dependency_graph = buildDependencyGraph(next);
  next.clarification_plan = optimizeClarifications(next);
  return next;
}

// A provisional decision can follow a refresh only while the same options
// and source spans still exist. Requirement IDs can change between passes.
export function restoreSelections(
  previous: AnalysisResult,
  fresh: AnalysisResult,
) {
  let next = fresh;
  for (const choice of previous.conflicts) {
    if (
      choice.resolution !== "chosen_by_user" ||
      choice.chosen_side_index == null
    )
      continue;
    const conflict = next.conflicts.find((c) => c.family === choice.family);
    if (
      !conflict ||
      conflict.resolution !== "open" ||
      conflict.sides.length !== choice.sides.length
    )
      continue;
    const indices = choice.sides.map((side) =>
      conflict.sides.findIndex(
        (s) =>
          side.claim_key === s.claim_key &&
          side.source_start === s.source_start &&
          side.source_end === s.source_end &&
          side.polarity === s.polarity,
      ),
    );
    const selected = indices[choice.chosen_side_index];
    if (selected != null && indices.every((i) => i >= 0))
      next = chooseConflictSide(next, conflict.id, selected);
  }
  return next;
}
