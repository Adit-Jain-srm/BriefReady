/**
 * Targeted Azure quote-repair retry.
 * One bounded retry only for candidates whose quotes failed exact verification.
 */

import { verifyExactQuote } from "@/core/evidence/verify-quote";
import type { AzureProposalParsed } from "./schema";
import { getAzureConfig } from "./client";
import { makeSafeDelimiters } from "@/core/evidence/injection";

const REPAIR_TIMEOUT_MS = 12_000;
const MAX_REPAIR_CANDIDATES = 8;

export interface QuoteRepairResult {
  proposal: AzureProposalParsed;
  attempted: boolean;
  failed_before: number;
  fixed: number;
  error: string | null;
}

function listFailedQuotes(
  source: string,
  proposal: AzureProposalParsed,
): AzureProposalParsed["candidates"] {
  return proposal.candidates.filter((c) => {
    if (c.proposed_status === "missing") return false;
    if (!c.source_quote?.trim()) return true;
    return !verifyExactQuote(source, c.source_quote).ok;
  });
}

function buildRepairPrompt(
  request: string,
  failed: AzureProposalParsed["candidates"],
): string {
  const { begin, end } = makeSafeDelimiters(request);
  return [
    begin,
    request,
    end,
    "",
    "The following candidates had source_quote values that are NOT exact substrings of the request.",
    "For each, either fix source_quote to an exact contiguous copy from the request, or set proposed_status to \"missing\" with empty source_quote.",
    "Do not invent new candidates. Return JSON: { candidates: [...] } with the same titles when possible.",
    "",
    JSON.stringify({ candidates: failed.slice(0, MAX_REPAIR_CANDIDATES) }),
  ].join("\n");
}

/**
 * If any Azure quotes fail verification, ask Azure once to repair only those.
 * Always re-verifies; unrepaired failures stay in the proposal for the engine to drop.
 */
export async function repairFailedQuotes(
  source: string,
  proposal: AzureProposalParsed,
): Promise<QuoteRepairResult> {
  const failed = listFailedQuotes(source, proposal);
  if (!failed.length) {
    return {
      proposal,
      attempted: false,
      failed_before: 0,
      fixed: 0,
      error: null,
    };
  }

  const config = getAzureConfig();
  if (!config) {
    return {
      proposal,
      attempted: false,
      failed_before: failed.length,
      fixed: 0,
      error: "Azure not configured for quote repair",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REPAIR_TIMEOUT_MS);

  try {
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
          {
            role: "system",
            content:
              "You repair source_quote fields only. Quotes must be exact substrings of the client request. JSON only.",
          },
          { role: "user", content: buildRepairPrompt(source, failed) },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1200,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        proposal,
        attempted: true,
        failed_before: failed.length,
        fixed: 0,
        // Status only — do not echo provider body into client-facing meta.
        error: `Quote repair HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return {
        proposal,
        attempted: true,
        failed_before: failed.length,
        fixed: 0,
        error: "Quote repair returned empty content",
      };
    }

    let parsed: { candidates?: AzureProposalParsed["candidates"] };
    try {
      parsed = JSON.parse(content) as {
        candidates?: AzureProposalParsed["candidates"];
      };
    } catch {
      const start = content.indexOf("{");
      const end = content.lastIndexOf("}");
      if (start < 0 || end <= start) {
        return {
          proposal,
          attempted: true,
          failed_before: failed.length,
          fixed: 0,
          error: "Quote repair response was not JSON",
        };
      }
      parsed = JSON.parse(content.slice(start, end + 1)) as {
        candidates?: AzureProposalParsed["candidates"];
      };
    }

    const repairedList = parsed.candidates ?? [];
    const byTitle = new Map(
      repairedList.map((c) => [c.title.toLowerCase(), c]),
    );

    let fixed = 0;
    const mergedCandidates = proposal.candidates.map((c) => {
      if (c.proposed_status === "missing") return c;
      if (verifyExactQuote(source, c.source_quote).ok) return c;
      const fix = byTitle.get(c.title.toLowerCase());
      if (!fix) return c;
      if (
        fix.proposed_status === "missing" ||
        (fix.source_quote && verifyExactQuote(source, fix.source_quote).ok)
      ) {
        fixed += 1;
        return { ...c, ...fix, provenance: "azure" as const };
      }
      return c;
    });

    return {
      proposal: { ...proposal, candidates: mergedCandidates },
      attempted: true,
      failed_before: failed.length,
      fixed,
      error: null,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Quote repair timed out"
          : err.message
        : "Quote repair failed";
    return {
      proposal,
      attempted: true,
      failed_before: failed.length,
      fixed: 0,
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}
