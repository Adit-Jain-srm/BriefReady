/**
 * Select the smallest useful clarification set that reaches ready-to-plan.
 */

import type {
  AnalysisResult,
  ClarificationQuestion,
  GapRadarCell,
  ReadinessScore,
  RequirementCategory,
} from "@/core/domain";
import { scoreReadiness } from "@/core/readiness/score";

export interface ClarificationPlan {
  question_ids: string[];
  estimated_score: number;
  target_band: ReadinessScore["band"];
}

interface CandidateQuestion {
  id: string;
  priority: ClarificationQuestion["priority"];
  gapIndexes: number[];
}

interface PlanState {
  question_ids: string[];
  priority_total: number;
}

function openGapIndexes(
  analysis: AnalysisResult,
  question: ClarificationQuestion,
): number[] {
  const categories = new Set<RequirementCategory>();
  if (question.category !== "ambiguity" && question.category !== "other") {
    categories.add(question.category);
  }

  const requirementById = new Map(
    analysis.requirements.map((requirement) => [requirement.id, requirement]),
  );
  for (const id of question.related_requirement_ids) {
    const requirement = requirementById.get(id);
    if (requirement) categories.add(requirement.category);
  }

  const indexes: number[] = [];
  analysis.gaps.forEach((gap, index) => {
    if (
      (gap.coverage === "missing" || gap.coverage === "unclear") &&
      categories.has(gap.category)
    ) {
      indexes.push(index);
    }
  });
  return indexes;
}

function coverageKey(indexes: Iterable<number>): string {
  return [...new Set(indexes)]
    .sort((a, b) => a - b)
    .join(",");
}

function coveredIndexes(key: string): number[] {
  return key === "" ? [] : key.split(",").map(Number);
}

function estimatedReadiness(
  gaps: GapRadarCell[],
  coverage: string,
): ReadinessScore {
  const resolved = new Set(coveredIndexes(coverage));
  const projected = gaps.map((gap, index) =>
    resolved.has(index) ? { ...gap, coverage: "confirmed" as const } : gap,
  );
  return scoreReadiness(projected);
}

function isBetterState(left: PlanState, right: PlanState): boolean {
  if (left.question_ids.length !== right.question_ids.length) {
    return left.question_ids.length < right.question_ids.length;
  }
  if (left.priority_total !== right.priority_total) {
    return left.priority_total < right.priority_total;
  }
  return left.question_ids.join("|") < right.question_ids.join("|");
}

function chooseBestProjection(
  states: Map<string, PlanState>,
  gaps: GapRadarCell[],
): { state: PlanState; readiness: ReadinessScore } {
  let bestState: PlanState = { question_ids: [], priority_total: 0 };
  let bestReadiness = scoreReadiness(gaps);

  for (const [coverage, state] of states) {
    const readiness = estimatedReadiness(gaps, coverage);
    const reachesTarget = readiness.score >= 75;
    const bestReachesTarget = bestReadiness.score >= 75;

    let better = false;
    if (reachesTarget !== bestReachesTarget) {
      better = reachesTarget;
    } else if (reachesTarget) {
      better =
        state.question_ids.length < bestState.question_ids.length ||
        (state.question_ids.length === bestState.question_ids.length &&
          (readiness.score > bestReadiness.score ||
            (readiness.score === bestReadiness.score &&
              isBetterState(state, bestState))));
    } else {
      better =
        readiness.score > bestReadiness.score ||
        (readiness.score === bestReadiness.score &&
          isBetterState(state, bestState));
    }

    if (better) {
      bestState = state;
      bestReadiness = readiness;
    }
  }

  return { state: bestState, readiness: bestReadiness };
}

/**
 * Answering a selected question is projected to resolve its open gap categories.
 * The dynamic program guarantees minimum question count for the fixed gap taxonomy.
 */
export function optimizeClarifications(
  analysis: AnalysisResult,
): ClarificationPlan {
  const current = scoreReadiness(analysis.gaps);
  if (current.score >= 75) {
    return {
      question_ids: [],
      estimated_score: current.score,
      target_band: current.band,
    };
  }

  const candidates: CandidateQuestion[] = analysis.questions
    .map((question) => ({
      id: question.id,
      priority: question.priority,
      gapIndexes: openGapIndexes(analysis, question),
    }))
    .filter((question) => question.gapIndexes.length > 0);

  const states = new Map<string, PlanState>([
    ["", { question_ids: [], priority_total: 0 }],
  ]);

  for (const candidate of candidates) {
    const snapshot = [...states.entries()];
    for (const [coverage, state] of snapshot) {
      const nextCoverage = coverageKey([
        ...coveredIndexes(coverage),
        ...candidate.gapIndexes,
      ]);
      const nextState: PlanState = {
        question_ids: [...state.question_ids, candidate.id],
        priority_total: state.priority_total + candidate.priority,
      };
      const existing = states.get(nextCoverage);
      if (!existing || isBetterState(nextState, existing)) {
        states.set(nextCoverage, nextState);
      }
    }
  }

  const best = chooseBestProjection(states, analysis.gaps);
  return {
    question_ids: best.state.question_ids,
    estimated_score: best.readiness.score,
    target_band: best.readiness.band,
  };
}
