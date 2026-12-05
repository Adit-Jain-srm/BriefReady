import { z } from "zod";
import {
  analyzeRequest,
  analyzeInputSchema,
  analysisResultSchema,
  type AnalysisResult,
} from "@/core";
import { compareAnalyses, type DriftReport } from "@/core/drift/compare";
import { analyzeImpact, type ImpactReport } from "@/core/impact/analyze";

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
  impact: z
    .object({
      severity: z.enum(["low", "medium", "high"]),
      changed_claims: z.array(z.unknown()),
      risk_flags: z.array(z.unknown()),
      readiness_delta: z.number(),
      summary: z.object({
        changed_claim_count: z.number(),
        risk_count: z.number(),
        new_conflicts: z.number(),
      }),
    })
    .optional(),
});

export type CompareUseCaseResult =
  | {
      ok: true;
      report: DriftReport;
      baseline: AnalysisResult;
      revised: AnalysisResult;
      impact: ImpactReport;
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
    const impact = analyzeImpact(baseline, revised, report);
    const payload = { report, baseline, revised, impact };
    const validated = compareResponseSchema.safeParse(payload);
    if (!validated.success) {
      return {
        ok: false,
        status: 500,
        error: "Compare produced an invalid result shape",
      };
    }
    return {
      ok: true,
      report: validated.data.report as DriftReport,
      baseline: validated.data.baseline,
      revised: validated.data.revised,
      impact,
    };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Compare failed",
    };
  }
}
