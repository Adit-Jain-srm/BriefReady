import { fetchAzureProposal, getAzureConfig } from "./client";
import type {
  LlmProposalOptions,
  LlmProposalProvider,
  LlmProposalResult,
} from "@/server/providers/types";

export class AzureFoundryProvider implements LlmProposalProvider {
  readonly kind = "azure" as const;

  get configured(): boolean {
    return getAzureConfig() !== null;
  }

  propose(
    request: string,
    options?: LlmProposalOptions,
  ): Promise<LlmProposalResult> {
    return fetchAzureProposal(request, options);
  }
}
