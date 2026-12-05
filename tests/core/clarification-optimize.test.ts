import { describe, expect, it } from "vitest";
import {
  analyzeRequest,
  optimizeClarifications,
  scoreReadiness,
  type AnalysisResult,
} from "@/core";

function analysisWithChoice(): AnalysisResult {
  const base = analyzeRequest("Build a website.");
  return {
    ...base,
    gaps: [
      {
        category: "deliverable",
        label: "Deliverable",
        coverage: "confirmed",
        note: "",
      },
      {
        category: "feature",
        label: "Features",
        coverage: "confirmed",
        note: "",
      },
      {
        category: "timeline",
        label: "Timeline",
        coverage: "missing",
        note: "",
      },
      {
        category: "budget",
        label: "Budget",
        coverage: "missing",
        note: "",
      },
    ],
    questions: [
      {
        id: "q-timeline",
        priority: 1,
        question: "What is the deadline?",
        addresses: "Timeline",
        category: "timeline",
        related_requirement_ids: [],
        editable: true,
      },
      {
        id: "q-budget",
        priority: 2,
        question: "What is the budget?",
        addresses: "Budget",
        category: "budget",
        related_requirement_ids: [],
        editable: true,
      },
    ],
  };
}

describe("clarification optimizer", () => {
  it("chooses a minimum question set that reaches ready-to-plan", () => {
    const analysis = analysisWithChoice();
    expect(scoreReadiness(analysis.gaps).score).toBe(50);

    const plan = optimizeClarifications(analysis);
    expect(plan.question_ids).toEqual(["q-timeline"]);
    expect(plan.estimated_score).toBe(75);
    expect(plan.target_band).toBe("ready_to_plan");
  });

  it("returns no questions when the analysis is already ready", () => {
    const analysis = analysisWithChoice();
    analysis.gaps = analysis.gaps.map((gap) => ({
      ...gap,
      coverage: "confirmed",
    }));

    expect(optimizeClarifications(analysis)).toEqual({
      question_ids: [],
      estimated_score: 100,
      target_band: "ready_to_plan",
    });
  });
});
