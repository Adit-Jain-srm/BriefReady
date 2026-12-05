import { z } from "zod";
import {
  analyzeRequest,
  analyzeInputSchema,
  analysisResultSchema,
  type AnalysisResult,
} from "@/core";
import { compareAnalyses, type DriftReport } from "@/core/drift/compare";

const compareInputSchema = z.object({
  baseline: analyzeInputSchema.shape.request,
  revised: analyzeInputSchema.shape.request,
});

const compareResponseSchema = z.object({
  report: z.object({
    baseline_request: z.string(),
    revised_request: z.string(),
    items: z.array(z.unknown()),
    readiness_before: z.object({
      score: z.number(),
      band: z.string(),
      confirmed_weight: z.number(),
      total_weight: z.number(),
      open_labels: z.array(z.string()),
    }),
    readiness_after: z.object({
      score: z.number(),
      band: z.string(),
      confirmed_weight: z.number(),
      total_weight: z.number(),
      open_labels: z.array(z.string()),
    }),
    summary: z.object({
      added: z.number(),
      removed: z.number(),
      changed: z.number(),
      clarified: z.number(),
      conflicted: z.number(),
      unchanged: z.number(),
    }),
  }),
  baseline: analysisResultSchema,
  revised: analysisResultSchema,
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
    const payload = { report, baseline, revised };
    const validated = compareResponseSchema.safeParse(payload);
    if (!validated.success) {
      return {
        ok: false,
        status: 500,
        error: "Compare produced an invalid result shape",
      };
    }
    return { ok: true, ...validated.data, report };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Compare failed",
    };
  }
}
