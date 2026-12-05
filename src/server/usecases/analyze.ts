import { z } from "zod";
import {
  analyzeInputSchema,
  analyzeRequest,
  analysisResultSchema,
  MAX_REQUEST_CHARS,
  type AnalyzeOptions,
  type AnalysisResult,
  type AzureProposal,
} from "@/core";
import { getProposalProvider } from "@/server/providers";
import { repairFailedQuotes } from "@/server/providers/azure/quote-repair";
import { redactPii, restorePiiDeep } from "@/server/privacy/redact";

const analyzeUseCaseInputSchema = analyzeInputSchema.extend({
  recover: z.boolean().optional(),
});

const MAX_RECOVERY_CLAUSES = 20;

export type AnalyzeUseCaseResult =
  | { ok: true; result: AnalysisResult }
  | { ok: false; status: number; error: string };

/**
 * Application use-case: validate → redact → propose → restore → analyze original.
 */
export async function runAnalyze(
  body: unknown,
): Promise<AnalyzeUseCaseResult> {
  const parsed = analyzeUseCaseInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid request",
    };
  }

  const original = parsed.data.request;
  if (original.length > MAX_REQUEST_CHARS) {
    return {
      ok: false,
      status: 400,
      error: `Request exceeds ${MAX_REQUEST_CHARS} characters`,
    };
  }

  const { text: redacted, map } = redactPii(original);

  let azureAttempted = false;
  let azureOk = false;
  let azureError: string | null = null;
  let azureProposal: AzureProposal | null = null;
  let quoteRepairAttempted = false;
  let quoteRepairFixed = 0;

  const provider = getProposalProvider();
  const forceRules = process.env.BRIEFREADY_FORCE_RULES === "1";
  const configPresent = provider?.configured ?? false;

  if (forceRules) {
    azureAttempted = false;
    azureError = "Rules-only mode forced";
  } else if (configPresent && provider) {
    azureAttempted = true;
    const azureResult = await provider.propose(redacted);
    if (azureResult.ok) {
      azureOk = true;
      if (provider.kind === "azure") {
        const repair = await repairFailedQuotes(
          redacted,
          azureResult.proposal,
        );
        quoteRepairAttempted = repair.attempted;
        quoteRepairFixed = repair.fixed;
        // Repair failures stay on quote_repair_* meta; do not paint a
        // successful provider proposal as azure_error.
        azureProposal = restorePiiDeep(repair.proposal, map);
      } else {
        azureProposal = restorePiiDeep(azureResult.proposal, map);
      }
    } else {
      azureError = azureResult.error;
    }
  } else if (!provider) {
    azureAttempted = false;
    azureError = `Unsupported LLM_PROVIDER: ${process.env.LLM_PROVIDER}`;
  } else if (!configPresent) {
    azureAttempted = false;
    azureError =
      provider.kind === "azure"
        ? "Azure OpenAI is not configured"
        : "OpenAI-compatible provider is not configured";
  }

  try {
    const analysisOptions = (): AnalyzeOptions => ({
      azureProposal,
      azureAttempted,
      azureOk,
      azureError,
      providerId: provider?.kind ?? "none",
      providerOk: azureOk,
      mode: azureOk ? "hybrid" : "rules-only",
      quoteRepairAttempted,
      quoteRepairFixed,
    });
    let result = analyzeRequest(original, analysisOptions());

    if (
      parsed.data.recover === true &&
      provider?.configured &&
      !forceRules &&
      azureOk &&
      result.coverage.unused.length > 0
    ) {
      const recoverySource = result.coverage.unused
        .slice(0, MAX_RECOVERY_CLAUSES)
        .map((clause) => clause.text)
        .join("\n");
      const recoveryRedaction = redactPii(recoverySource);
      const focusedClauses = recoveryRedaction.text
        .split("\n")
        .map((clause) => clause.trim())
        .filter((clause) => clause.length > 0);
      const recovery = await provider.propose(recoveryRedaction.text, {
        focusClauses: focusedClauses,
      });

      if (recovery.ok) {
        const recoveredProposal = restorePiiDeep(
          recovery.proposal,
          recoveryRedaction.map,
        );
        azureProposal = {
          candidates: [
            ...(azureProposal?.candidates ?? []),
            ...recoveredProposal.candidates,
          ],
          questions: [
            ...(azureProposal?.questions ?? []),
            ...(recoveredProposal.questions ?? []),
          ],
        };
        result = analyzeRequest(original, analysisOptions());
      }
    }

    const validated = analysisResultSchema.safeParse(result);
    if (!validated.success) {
      return {
        ok: false,
        status: 500,
        error: "Analysis produced an invalid result shape",
      };
    }

    return { ok: true, result: validated.data };
  } catch (err) {
    return {
      ok: false,
      status: 500,
      error: err instanceof Error ? err.message : "Analysis failed",
    };
  }
}
