import { z } from "zod";
import {
  analyzeRequest,
  analyzeInputSchema,
  type AnalysisResult,
} from "@/core";
import { compareAnalyses, type DriftReport } from "@/core/drift/compare";

const compareInputSchema = z.object({
  baseline: analyzeInputSchema.shape.request,
  revised: analyzeInputSchema.shape.request,
});

export type CompareUseCaseResult =
  | {
      ok: true;
      report: DriftReport;
      baseline: AnalysisResult;
      revised: AnalysisResult;
    }
  | { ok: false; status: number; error: string };

export async function runCompare(body: unknown): Promise<CompareUseCaseResult> {
  const parsed = compareInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid compare payload",
    };
  }

  try {
    const baseline = analyzeRequest(parsed.data.baseline, {
      mode: "rules-only",
      azureAttempted: false,
      azureOk: false,
    });
    const revised = analyzeRequest(parsed.data.revised, {
      mode: "rules-only",
      azureAttempted: false,
      azureOk: false,
    });
    const report = compareAnalyses(baseline, revised);
    return { ok: true, report, baseline, revised };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Compare failed",
    };
  }
}
