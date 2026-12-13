/**
 * Streaming analyse — emit pipeline stages + early rules preview, then hybrid result.
 * Keeps JSON `runAnalyze` intact for non-stream clients.
 */

import { intakeSchema } from "@/core/domain/schemas";
import { replayReplies, ReplyLimitError } from "@/core/reply/apply";
import { assembleEvidence } from "@/core/evidence/sources";
import {
  analyzeRequest,
  analysisResultSchema,
  type AnalyzeOptions,
  type AnalysisResult,
  type AzureProposal,
} from "@/core";
import type {
  AnalyzeStreamEvent,
  AnalyzeStreamPartial,
} from "@/lib/analyze-stream-types";
export type {
  AnalyzeStreamEvent,
  AnalyzeStreamStage,
  AnalyzeStreamPartial,
} from "@/lib/analyze-stream-types";
import { getProposalProvider } from "@/server/providers";
import { repairFailedQuotes } from "@/server/providers/azure/quote-repair";
import { redactPii, restorePiiDeep } from "@/server/privacy/redact";

const MAX_RECOVERY_CLAUSES = 20;

const TOTAL_STAGES = 7;

function stage(index: number, id: string, label: string): AnalyzeStreamEvent {
  return {
    event: "stage",
    data: { id, label, index, total: TOTAL_STAGES },
  };
}

function previewFrom(
  result: AnalysisResult,
  mode: AnalyzeStreamPartial["mode"],
  hint?: string,
): AnalyzeStreamPartial {
  return {
    requirements: result.requirements
      .filter(
        (r) =>
          r.status === "confirmed" ||
          r.status === "unclear" ||
          r.status === "missing",
      )
      .slice(0, 16),
    readiness: result.readiness,
    mode,
    meta_hint: hint,
  };
}

function aborted(signal?: AbortSignal): boolean {
  return signal?.aborted === true;
}

/**
 * Async generator of SSE-friendly analyse events.
 */
export async function* runAnalyzeStream(
  body: unknown,
  options?: { signal?: AbortSignal },
): AsyncGenerator<AnalyzeStreamEvent> {
  const signal = options?.signal;
  const parsed = intakeSchema.safeParse(body);
  if (!parsed.success) {
    yield {
      event: "error",
      data: {
        error: parsed.error.issues[0]?.message ?? "Invalid request",
        status: 400,
      },
    };
    return;
  }

  const { text: original, pages: sourcePages } = assembleEvidence(
    parsed.data.request,
    parsed.data.sources,
  );

  if (aborted(signal)) {
    yield {
      event: "error",
      data: { error: "Analysis cancelled", status: 499 },
    };
    return;
  }

  yield stage(0, "read", "Reading request…");
  yield stage(1, "redact", "Redacting sensitive details…");
  const { text: redacted, map } = redactPii(original);

  yield stage(2, "rules", "Building rules ledger…");
  const rulesPreview = analyzeRequest(original, {
    sourcePages,
    mode: "rules-only",
    azureAttempted: false,
    azureOk: false,
    azureError: null,
    providerId: "none",
    providerOk: false,
  });
  yield {
    event: "partial",
    data: previewFrom(
      rulesPreview,
      "rules-preview",
      "Rules preview — hybrid verification still running",
    ),
  };

  let azureAttempted = false;
  let azureOk = false;
  let azureError: string | null = null;
  let azureProposal: AzureProposal | null = null;
  let quoteRepairAttempted = false;
  let quoteRepairFixed = 0;

  const provider = getProposalProvider();
  const forceRules = process.env.BRIEFREADY_FORCE_RULES === "1";
  const configPresent = provider?.configured ?? false;
  const willCallLlm = !forceRules && Boolean(configPresent && provider);

  yield stage(
    3,
    "propose",
    willCallLlm
      ? "Proposing candidates (LLM)…"
      : forceRules
        ? "Rules-only mode — skipping LLM…"
        : "LLM unavailable — continuing with rules…",
  );

  if (forceRules) {
    azureAttempted = false;
    azureError = "Rules-only mode forced";
    yield stage(4, "repair", "Rules-only mode — skipping quote repair…");
  } else if (configPresent && provider) {
    azureAttempted = true;
    if (aborted(signal)) {
      yield {
        event: "error",
        data: { error: "Analysis cancelled", status: 499 },
      };
      return;
    }
    const azureResult = await provider.propose(redacted);
    if (aborted(signal)) {
      yield {
        event: "error",
        data: { error: "Analysis cancelled", status: 499 },
      };
      return;
    }
    if (azureResult.ok) {
      azureOk = true;
      yield stage(4, "repair", "Repairing unverified quotes…");
      if (provider.kind === "azure") {
        const repair = await repairFailedQuotes(redacted, azureResult.proposal);
        if (aborted(signal)) {
          yield {
            event: "error",
            data: { error: "Analysis cancelled", status: 499 },
          };
          return;
        }
        quoteRepairAttempted = repair.attempted;
        quoteRepairFixed = repair.fixed;
        azureProposal = restorePiiDeep(repair.proposal, map);
      } else {
        azureProposal = restorePiiDeep(azureResult.proposal, map);
      }
    } else {
      azureError = azureResult.error;
      yield stage(4, "repair", "LLM proposal failed — using rules path…");
    }
  } else if (!provider) {
    azureAttempted = false;
    azureError = `Unsupported LLM_PROVIDER: ${process.env.LLM_PROVIDER}`;
    yield stage(4, "repair", "Provider unsupported — using rules path…");
  } else {
    azureAttempted = false;
    azureError =
      provider.kind === "azure"
        ? "Azure OpenAI is not configured"
        : "OpenAI-compatible provider is not configured";
    yield stage(4, "repair", "Provider not configured — using rules path…");
  }

  const analysisOptions = (): AnalyzeOptions => ({
    sourcePages,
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

  try {
    if (aborted(signal)) {
      yield {
        event: "error",
        data: { error: "Analysis cancelled", status: 499 },
      };
      return;
    }

    yield stage(5, "verify", "Verifying against evidence…");
    let result = azureOk
      ? analyzeRequest(original, analysisOptions())
      : {
          ...rulesPreview,
          meta: {
            ...rulesPreview.meta,
            azure_attempted: azureAttempted,
            azure_error: azureError,
            provider_id: provider?.kind ?? "none",
          },
        };

    yield {
      event: "partial",
      data: previewFrom(
        result,
        azureOk ? "hybrid-preview" : "rules-preview",
        azureOk ? "Hybrid ledger assembling…" : "Rules-only ledger",
      ),
    };

    if (
      parsed.data.recover === true &&
      provider?.configured &&
      !forceRules &&
      azureOk &&
      result.coverage.unused.length > 0
    ) {
      yield stage(6, "recover", "Recovering unused clauses…");
      if (aborted(signal)) {
        yield {
          event: "error",
          data: { error: "Analysis cancelled", status: 499 },
        };
        return;
      }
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
    } else {
      yield stage(6, "assemble", "Assembling artefacts…");
    }

    // Keep previous replies out of provider prompts. Recheck the combined
    // evidence locally after collecting any new proposals.
    const replies = parsed.data.replies;
    if (replies) {
      result = replayReplies(
        result,
        replies.text,
        replies.decisions,
        analysisOptions(),
      );
    }
    const validated = analysisResultSchema.safeParse(result);
    if (!validated.success) {
      yield {
        event: "error",
        data: {
          error: "Analysis produced an invalid result shape",
          status: 500,
        },
      };
      return;
    }

    yield { event: "result", data: validated.data };
  } catch (err) {
    if (aborted(signal)) {
      yield {
        event: "error",
        data: { error: "Analysis cancelled", status: 499 },
      };
      return;
    }
    yield {
      event: "error",
      data: {
        error: err instanceof Error ? err.message : "Analysis failed",
        status: err instanceof ReplyLimitError ? 400 : 500,
      },
    };
  }
}

export function encodeSseFrame(event: AnalyzeStreamEvent): string {
  return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
}
