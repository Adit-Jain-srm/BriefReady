import type { AnalysisResult, Requirement } from "@/core/domain";

export type AnalyzeStreamStage = {
  id: string;
  label: string;
  index: number;
  total: number;
};

export type AnalyzeStreamPartial = {
  requirements: Requirement[];
  readiness: AnalysisResult["readiness"];
  mode: "rules-preview" | "hybrid-preview";
  meta_hint?: string;
};

export type AnalyzeStreamEvent =
  | { event: "stage"; data: AnalyzeStreamStage }
  | { event: "partial"; data: AnalyzeStreamPartial }
  | { event: "result"; data: AnalysisResult }
  | { event: "error"; data: { error: string; status: number } };
