import type { AzureProposalParsed } from "@/server/providers/azure/schema";

export type LlmProposalResult =
  | { ok: true; proposal: AzureProposalParsed }
  | { ok: false; error: string };

export interface LlmProposalOptions {
  focusClauses?: readonly string[];
  timeoutMs?: number;
}

export interface LlmProposalProvider {
  readonly kind: "azure" | "openai";
  readonly configured: boolean;
  propose(
    request: string,
    options?: LlmProposalOptions,
  ): Promise<LlmProposalResult>;
}
