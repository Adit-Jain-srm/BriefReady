/**
 * Client SSE reader for /api/analyze/stream (Akhil-style progressive analyse).
 */

import type { AnalysisResult } from "@/lib/engine";
import type {
  AnalyzeStreamStage,
  AnalyzeStreamPartial,
} from "./analyze-stream-types";
export type {
  AnalyzeStreamStage,
  AnalyzeStreamPartial,
} from "./analyze-stream-types";
import { z } from "zod";
import {
  analysisResultSchema,
  readinessScoreSchema,
  requirementSchema,
} from "@/core/domain/schemas";

export type AnalyzeStreamHandlers = {
  sources?: import("@/core/evidence/sources").EvidenceFile[];
  onStage?: (stage: AnalyzeStreamStage) => void;
  onPartial?: (partial: AnalyzeStreamPartial) => void;
  signal?: AbortSignal;
};

export class AnalyzeStreamError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "AnalyzeStreamError";
    this.status = status;
  }
}

export function parseSseFrame(
  raw: string,
): { event: string; data: unknown } | null {
  const lines = raw.split("\n");
  let event = "message";
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trimStart());
    }
  }
  if (dataLines.length === 0) return null;
  const joined = dataLines.join("\n");
  try {
    return { event, data: JSON.parse(joined) as unknown };
  } catch {
    return { event, data: joined };
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

const previewSchema = z.object({
  requirements: z.array(requirementSchema).max(16),
  readiness: readinessScoreSchema,
  mode: z.enum(["hybrid-preview", "rules-preview"]),
  meta_hint: z.string().optional(),
});

/**
 * Consume progressive analyse SSE. Resolves with the final AnalysisResult.
 */
async function analyzeRequestJson(
  request: string,
  opts: AnalyzeStreamHandlers & { recover?: boolean },
): Promise<AnalysisResult> {
  opts.onStage?.({
    id: "fallback",
    label: "Analysing (non-stream)…",
    index: 0,
    total: 1,
  });
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      request,
      sources: opts.sources,
      recover: opts.recover === true,
    }),
    signal: opts.signal,
  });
  let data: AnalysisResult & { error?: string };
  try {
    data = (await res.json()) as AnalysisResult & { error?: string };
  } catch {
    throw new AnalyzeStreamError(
      res.ok
        ? "Analysis returned invalid JSON"
        : `Analysis failed (${res.status})`,
      res.status || 502,
    );
  }
  if (!res.ok) {
    throw new AnalyzeStreamError(data.error ?? "Analysis failed", res.status);
  }
  const parsed = analysisResultSchema.safeParse(data);
  if (!parsed.success) {
    throw new AnalyzeStreamError("Analysis returned an incomplete result", 502);
  }
  return parsed.data;
}

export async function analyzeRequestStream(
  request: string,
  opts: AnalyzeStreamHandlers & { recover?: boolean } = {},
): Promise<AnalysisResult> {
  let res: Response;
  try {
    res = await fetch("/api/analyze/stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        request,
        sources: opts.sources,
        recover: opts.recover === true,
      }),
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    // Network / proxy blocked stream — fall back to JSON analyse.
    return analyzeRequestJson(request, opts);
  }

  const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
  if (res.status === 404 || res.status === 405)
    return analyzeRequestJson(request, opts);
  if (
    contentType.includes("application/json") ||
    (res.ok && !contentType.includes("text/event-stream"))
  ) {
    // Non-SSE response (proxy/gateway) — use JSON path.
    if (contentType.includes("application/json") && !res.ok) {
      let message = `Analysis failed (${res.status})`;
      try {
        const data = (await res.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        /* ignore */
      }
      throw new AnalyzeStreamError(message, res.status);
    }
    if (contentType.includes("application/json") && res.ok) {
      // Unexpected JSON 200 from stream URL — accept only if shaped.
      try {
        const data: unknown = await res.json();
        const parsed = analysisResultSchema.safeParse(data);
        if (parsed.success) return parsed.data;
      } catch {
        /* fall through */
      }
      return analyzeRequestJson(request, opts);
    }
    return analyzeRequestJson(request, opts);
  }

  if (!res.ok) {
    let message = `Analysis failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* ignore */
    }
    // Rate limits / validation should surface; other gateway failures can JSON-retry.
    if (res.status >= 500) {
      try {
        return await analyzeRequestJson(request, opts);
      } catch {
        throw new AnalyzeStreamError(message, res.status);
      }
    }
    throw new AnalyzeStreamError(message, res.status);
  }

  if (!res.body) {
    return analyzeRequestJson(request, opts);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalResult: AnalysisResult | null = null;

  const handleFrame = (frame: {
    event: string;
    data: unknown;
  }): AnalyzeStreamError | null => {
    if (!isRecord(frame.data)) return null;

    if (frame.event === "stage") {
      const id = typeof frame.data.id === "string" ? frame.data.id : "";
      const label =
        typeof frame.data.label === "string" ? frame.data.label : "";
      const index = typeof frame.data.index === "number" ? frame.data.index : 0;
      const total = typeof frame.data.total === "number" ? frame.data.total : 1;
      if (label) {
        opts.onStage?.({ id, label, index, total });
      }
      return null;
    }

    if (frame.event === "partial") {
      const partial = previewSchema.safeParse(frame.data);
      if (partial.success) opts.onPartial?.(partial.data);
      return null;
    }

    if (frame.event === "error") {
      const message =
        typeof frame.data.error === "string"
          ? frame.data.error
          : "Analysis failed";
      const status =
        typeof frame.data.status === "number" ? frame.data.status : 500;
      return new AnalyzeStreamError(message, status);
    }

    if (frame.event === "result") {
      const parsed = analysisResultSchema.safeParse(frame.data);
      if (parsed.success) {
        finalResult = parsed.data;
      } else {
        return new AnalyzeStreamError(
          "Analysis result frame was incomplete",
          502,
        );
      }
    }
    return null;
  };

  const throwIfStreamError = (pending: AnalyzeStreamError | null) => {
    if (!pending) return;
    if (pending.status === 499) {
      throw new DOMException("Analysis cancelled", "AbortError");
    }
    throw pending;
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n/g, "\n");

      let sepIdx = buffer.indexOf("\n\n");
      while (sepIdx !== -1) {
        const rawFrame = buffer.slice(0, sepIdx);
        buffer = buffer.slice(sepIdx + 2);
        const parsed = parseSseFrame(rawFrame);
        if (parsed) throwIfStreamError(handleFrame(parsed));
        sepIdx = buffer.indexOf("\n\n");
      }
    }

    buffer += decoder.decode();
    buffer = buffer.replace(/\r\n/g, "\n").trim();
    if (buffer) {
      for (const rawFrame of buffer.split("\n\n")) {
        const parsed = parseSseFrame(rawFrame);
        if (parsed) throwIfStreamError(handleFrame(parsed));
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    if (opts.signal?.aborted) {
      throw new DOMException("Analysis cancelled", "AbortError");
    }
    throw err;
  } finally {
    try {
      reader.releaseLock();
    } catch {
      /* already released */
    }
  }

  if (!finalResult) {
    if (opts.signal?.aborted) {
      throw new DOMException("Analysis cancelled", "AbortError");
    }
    throw new AnalyzeStreamError(
      "Analysis stream ended before a final result",
      502,
    );
  }

  return finalResult;
}
