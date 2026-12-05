import { PROPOSAL_TIMEOUT_MS } from "@/server/providers/azure/client";
import {
  SYSTEM_PROMPT,
  buildFocusedUserPrompt,
  buildUserPrompt,
} from "@/server/providers/azure/prompt";
import { azureProposalSchema } from "@/server/providers/azure/schema";
import type {
  LlmProposalOptions,
  LlmProposalProvider,
  LlmProposalResult,
} from "@/server/providers/types";

interface OpenAICompatibleConfig {
  chatUrl: string;
  apiKey: string | null;
  model: string;
}

function getOpenAICompatibleConfig(): OpenAICompatibleConfig | null {
  const apiKey =
    process.env.OPENAI_API_KEY ??
    process.env.OPENAI_COMPATIBLE_API_KEY ??
    null;
  const model =
    process.env.OPENAI_MODEL ?? process.env.OPENAI_COMPATIBLE_MODEL;
  const configuredBase =
    process.env.OPENAI_BASE_URL ??
    process.env.OPENAI_COMPATIBLE_BASE_URL;
  const baseUrl = (
    configuredBase ?? (apiKey ? "https://api.openai.com/v1" : "")
  ).replace(/\/$/, "");

  if (!baseUrl || !model) return null;

  return {
    chatUrl: baseUrl.endsWith("/chat/completions")
      ? baseUrl
      : `${baseUrl}/chat/completions`,
    apiKey,
    model,
  };
}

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

function sanitizeProviderBody(body: string): string {
  return body
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted]")
    .replace(/\bsk-[A-Za-z0-9_-]+\b/g, "[redacted]")
    .replace(
      /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g,
      "[redacted]",
    )
    .slice(0, 120);
}

export class OpenAICompatibleProvider implements LlmProposalProvider {
  readonly kind = "openai" as const;

  get configured(): boolean {
    return getOpenAICompatibleConfig() !== null;
  }

  async propose(
    request: string,
    options: LlmProposalOptions = {},
  ): Promise<LlmProposalResult> {
    const config = getOpenAICompatibleConfig();
    if (!config) {
      return {
        ok: false,
        error: "OpenAI-compatible provider is not configured",
      };
    }

    const timeoutMs = Math.min(
      Math.max(options.timeoutMs ?? PROPOSAL_TIMEOUT_MS, 1_000),
      PROPOSAL_TIMEOUT_MS,
    );
    const prompt = options.focusClauses?.length
      ? buildFocusedUserPrompt(request, options.focusClauses)
      : buildUserPrompt(request);
    let lastError = "OpenAI-compatible request failed";

    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (config.apiKey) {
          headers.Authorization = `Bearer ${config.apiKey}`;
        }

        const response = await fetch(config.chatUrl, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model: config.model,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              { role: "user", content: prompt },
            ],
            response_format: { type: "json_object" },
            max_tokens: 2500,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const safeBody = sanitizeProviderBody(
            await response.text().catch(() => ""),
          );
          lastError = `OpenAI-compatible HTTP ${response.status}: ${safeBody}`;
          const retryable =
            response.status === 408 ||
            response.status === 429 ||
            response.status >= 500;
          if (!retryable) return { ok: false, error: lastError };
          continue;
        }

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content;
        if (!content) {
          lastError = "OpenAI-compatible provider returned empty content";
          continue;
        }

        return {
          ok: true,
          proposal: azureProposalSchema.parse(extractJson(content)),
        };
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          lastError = "OpenAI-compatible request timed out";
          break;
        }
        lastError = error instanceof Error ? error.message : String(error);
      } finally {
        clearTimeout(timer);
      }
    }

    return { ok: false, error: lastError };
  }
}
