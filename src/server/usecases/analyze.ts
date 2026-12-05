import {
  analyzeInputSchema,
  analyzeRequest,
  analysisResultSchema,
  MAX_REQUEST_CHARS,
  type AnalysisResult,
  type AzureProposal,
} from "@/core";
import { fetchAzureProposal } from "@/server/providers/azure";
import { repairFailedQuotes } from "@/server/providers/azure/quote-repair";
import { redactPii, restorePiiDeep } from "@/server/privacy/redact";

export type AnalyzeUseCaseResult =
  | { ok: true; result: AnalysisResult }
  | { ok: false; status: number; error: string };

/**
 * Application use-case: validate → redact for Azure → propose → restore → analyze original.
 */
export async function runAnalyze(
  body: unknown,
): Promise<AnalyzeUseCaseResult> {
  const parsed = analyzeInputSchema.safeParse(body);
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

  const configPresent = Boolean(
    process.env.AZURE_OPENAI_API_KEY &&
      (process.env.AZURE_OPENAI_BASE_URL ||
        process.env.AZURE_OPENAI_ENDPOINT) &&
      (process.env.AZURE_OPENAI_DEPLOYMENT ||
        process.env.AZURE_OPENAI_CHAT_DEPLOYMENT),
  );

  if (configPresent && process.env.BRIEFREADY_FORCE_RULES !== "1") {
    azureAttempted = true;
    const azureResult = await fetchAzureProposal(redacted);
    if (azureResult.ok) {
      azureOk = true;
      const repair = await repairFailedQuotes(redacted, azureResult.proposal);
      quoteRepairAttempted = repair.attempted;
      quoteRepairFixed = repair.fixed;
      // Repair failures stay on quote_repair_* meta; do not paint a successful
      // Azure proposal as azure_error.
      azureProposal = restorePiiDeep(repair.proposal, map);
    } else {
      azureError = azureResult.error;
    }
  } else if (!configPresent) {
    azureAttempted = false;
    azureError = "Azure OpenAI is not configured";
  } else {
    azureAttempted = false;
    azureError = "Rules-only mode forced";
  }

  try {
    const result = analyzeRequest(original, {
      azureProposal,
      azureAttempted,
      azureOk,
      azureError,
      mode: azureOk ? "hybrid" : "rules-only",
      quoteRepairAttempted,
      quoteRepairFixed,
    });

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
