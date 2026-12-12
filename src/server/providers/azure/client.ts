import { ZodError } from "zod";
import { azureProposalSchema, type AzureProposalParsed } from "./schema";
import {
  SYSTEM_PROMPT,
  buildFocusedUserPrompt,
  buildUserPrompt,
} from "./prompt";
import type {
  LlmProposalOptions,
  LlmProposalResult,
} from "@/server/providers/types";

function summarizeProviderError(err: unknown): string {
  if (err instanceof ZodError) {
    const paths = [
      ...new Set(
        err.issues
          .map((issue) => issue.path.join(".") || "(root)")
          .filter(Boolean),
      ),
    ].slice(0, 4);
    return `Azure proposal failed validation (${paths.join(", ") || "shape"})`;
  }
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "string"
        ? err
        : "Unknown Azure error";
  // Judge-facing: no stack frames, secrets, or giant blobs
  const cleaned = raw
    .replace(/\r?\n[\s\S]*/g, "")
    .replace(/sk-[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/api-key[=:]\s*\S+/gi, "api-key=[redacted]")
    .slice(0, 160)
    .trim();
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|network/i.test(cleaned)) {
    return "Azure OpenAI network error — falling back to rules-only";
  }
  if (/timeout|aborted|AbortError/i.test(cleaned)) {
    return "Azure OpenAI request timed out";
  }
  if (/401|403|Unauthorized|Forbidden/i.test(cleaned)) {
    return "Azure OpenAI authentication failed — check API key";
  }
  if (/429|rate limit/i.test(cleaned)) {
    return "Azure OpenAI rate limited — try again shortly";
  }
  return cleaned || "Azure OpenAI request failed";
}

/** Keep under Vercel hobby ~60s when paired with optional quote-repair. */
export const PROPOSAL_TIMEOUT_MS = 18_000;

export interface AzureConfig {
  /** OpenAI-compatible chat completions URL (.../openai/v1/chat/completions) */
  chatUrl: string;
  apiKey: string;
  deployment: string;
}

export function getAzureConfig(): AzureConfig | null {
  if (process.env.BRIEFREADY_FORCE_RULES === "1") return null;

  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const deployment =
    process.env.AZURE_OPENAI_DEPLOYMENT ||
    process.env.AZURE_OPENAI_CHAT_DEPLOYMENT ||
    process.env.AZURE_OPENAI_GPT4O_DEPLOYMENT;

  const baseUrl = process.env.AZURE_OPENAI_BASE_URL?.replace(/\/$/, "");
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT?.replace(/\/$/, "");

  if (!apiKey || !deployment) return null;

  const root =
    baseUrl ||
    (endpoint ? `${endpoint}/openai/v1` : null);

  if (!root) return null;

  return {
    chatUrl: `${root}/chat/completions`,
    apiKey,
    deployment,
  };
}

export type AzureFetchResult = LlmProposalResult;

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model response was not valid JSON");
  }
}

async function callOnce(
  config: AzureConfig,
  request: string,
  signal: AbortSignal,
  focusClauses?: readonly string[],
): Promise<AzureProposalParsed> {
  const prompt = focusClauses?.length
    ? buildFocusedUserPrompt(request, focusClauses)
    : buildUserPrompt(request);
  const res = await fetch(config.chatUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": config.apiKey,
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.deployment,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 2500,
    }),
    signal,
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const safe = body
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted]")
      .replace(/\bsk-[A-Za-z0-9_-]+\b/g, "[redacted]")
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted]")
      .slice(0, 120);
    throw new Error(`Azure OpenAI HTTP ${res.status}: ${safe}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Azure OpenAI returned empty content");

  const parsed = extractJson(content);
  return azureProposalSchema.parse(parsed);
}

/**
 * Fetch Azure proposals with 25s timeout and one retry on malformed output.
 */
export async function fetchAzureProposal(
  request: string,
  options: LlmProposalOptions = {},
): Promise<AzureFetchResult> {
  const config = getAzureConfig();
  if (!config) {
    return { ok: false, error: "Azure OpenAI is not configured" };
  }

  let lastError = "unknown";
  const timeoutMs = Math.min(
    Math.max(options.timeoutMs ?? PROPOSAL_TIMEOUT_MS, 1_000),
    PROPOSAL_TIMEOUT_MS,
  );
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const proposal = await callOnce(
        config,
        request,
        controller.signal,
        options.focusClauses,
      );
      return { ok: true, proposal };
    } catch (err) {
      lastError = summarizeProviderError(err);
      if (err instanceof Error && err.name === "AbortError") {
        lastError = "Azure OpenAI request timed out";
        break;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  return { ok: false, error: lastError };
}
