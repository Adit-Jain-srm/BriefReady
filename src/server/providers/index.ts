import { AzureFoundryProvider } from "@/server/providers/azure";
import { OpenAICompatibleProvider } from "@/server/providers/openai-compatible";
import type { LlmProposalProvider } from "@/server/providers/types";

export function getProposalProvider(): LlmProposalProvider | null {
  const provider = (process.env.LLM_PROVIDER ?? "azure").toLowerCase();

  if (provider === "azure") return new AzureFoundryProvider();
  if (provider === "openai") return new OpenAICompatibleProvider();
  return null;
}

export type {
  LlmProposalOptions,
  LlmProposalProvider,
  LlmProposalResult,
} from "@/server/providers/types";
