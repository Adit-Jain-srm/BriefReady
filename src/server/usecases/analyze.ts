import type { AnalysisResult } from "@/core";
import { runAnalyzeStream } from "@/server/usecases/analyze-stream";

export type AnalyzeUseCaseResult =
  | { ok: true; result: AnalysisResult }
  | { ok: false; status: number; error: string };

/**
 * Sync analyse use-case — consumes the same pipeline as SSE streaming,
 * discarding intermediate stage/partial events.
 */
export async function runAnalyze(
  body: unknown,
): Promise<AnalyzeUseCaseResult> {
  let result: AnalysisResult | null = null;

  for await (const event of runAnalyzeStream(body)) {
    if (event.event === "error") {
      return {
        ok: false,
        status: event.data.status,
        error: event.data.error,
      };
    }
    if (event.event === "result") {
      result = event.data;
    }
  }

  if (!result) {
    return {
      ok: false,
      status: 500,
      error: "Analysis produced no result",
    };
  }

  return { ok: true, result };
}
