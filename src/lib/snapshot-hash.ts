import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";
import type { AnalysisResult } from "@/core/domain";

export async function hashConfirmedScope(
  analysis: AnalysisResult | null,
): Promise<string> {
  const canonical = canonicalizeConfirmedScope(analysis);
  const data = new TextEncoder().encode(canonical);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
