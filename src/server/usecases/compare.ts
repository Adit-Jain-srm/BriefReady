import { z } from "zod";
import {
  analyzeRequest,
  analyzeInputSchema,
  analysisResultSchema,
  type AnalysisResult,
  type AzureProposal,
} from "@/core";
import { compareAnalyses, type DriftReport } from "@/core/drift/compare";
import { analyzeImpact, type ImpactReport } from "@/core/impact/analyze";
import { sanitizeClientAnalysis } from "@/server/security/sanitize-analysis";
import { getProposalProvider } from "@/server/providers";
import { redactPii, restorePiiDeep } from "@/server/privacy/redact";

const COMPARE_PROPOSAL_TIMEOUT_MS = 12_000;

async function analyzeSide(text: string): Promise<AnalysisResult> {
  const forceRules = process.env.BRIEFREADY_FORCE_RULES === "1";
  const provider = getProposalProvider();
  if (forceRules || !provider?.configured) {
    return analyzeRequest(text, {
      mode: "rules-only",
      azureAttempted: false,
      azureOk: false,
      azureError: forceRules
        ? "Rules-only mode forced"
        : provider
          ? "Provider not configured"
          : "No LLM provider",
      providerId: provider?.kind ?? "none",
      providerOk: false,
    });
  }

  const { text: redacted, map } = redactPii(text);
  const azureResult = await provider.propose(redacted, {
    timeoutMs: COMPARE_PROPOSAL_TIMEOUT_MS,
  });

  if (!azureResult.ok) {
    return analyzeRequest(text, {
      mode: "rules-only",
      azureAttempted: true,
      azureOk: false,
      azureError: azureResult.error,
      providerId: provider.kind,
      providerOk: false,
    });
  }

  const proposal = restorePiiDeep(azureResult.proposal, map) as AzureProposal;
  return analyzeRequest(text, {
    azureProposal: proposal,
    mode: "hybrid",
    azureAttempted: true,
    azureOk: true,
    azureError: null,
    providerId: provider.kind,
    providerOk: true,
  });
}

const compareInputSchema = z.object({
  baseline: z.union([
    analyzeInputSchema.shape.request,
    analysisResultSchema.refine((result) =>
      Boolean(result.source_pages?.length || result.reply_evidence),
    ),
  ]),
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
    // A file-backed baseline already carries the chronology, confirmed
    // client decisions and OCR confidence that a flat paste would discard.
    const input = parsed.data.baseline;
    const baselineRun =
      typeof input === "string"
        ? analyzeSide(input)
        : sanitizeClientAnalysis(input);
    const original = typeof input === "string" ? input : input.original_request;
    const revisedRun =
      original === parsed.data.revised
        ? baselineRun
        : analyzeSide(parsed.data.revised);
    const sides = await Promise.all([baselineRun, revisedRun]);
    // A timeout on one side must not turn a provider-only finding into scope drift.
    const bothHybrid = sides.every((side) => side.meta.mode === "hybrid");
    const [baseline, revised] = sides.map((side) => {
      if (bothHybrid || side.meta.mode === "rules-only" || side.reply_evidence)
        return side;
      return analyzeRequest(side.original_request, {
        sourcePages: side.source_pages,
        mode: "rules-only",
        azureAttempted: side.meta.azure_attempted,
        azureOk: side.meta.azure_ok,
        providerId: side.meta.provider_id,
        providerOk: side.meta.provider_ok,
      });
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
