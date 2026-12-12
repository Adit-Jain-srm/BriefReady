import type { AnalysisResult } from "../domain";

export const REPLY_SEPARATOR = "\n\n[Client Follow-Up Reply]\n";

export function evidenceCorpus(
  analysis: Pick<AnalysisResult, "original_request" | "reply_evidence">,
): string {
  return analysis.reply_evidence
    ? analysis.original_request + REPLY_SEPARATOR + analysis.reply_evidence
    : analysis.original_request;
}

/** Older drafts kept follow-ups inline. Split only at the saved request boundary. */
export function restoreReplyEvidence(
  request: string,
  analysis: AnalysisResult,
): AnalysisResult {
  const original = request.trim();
  const prefix = original + REPLY_SEPARATOR;
  if (analysis.reply_evidence || !analysis.original_request.startsWith(prefix))
    return analysis;
  return {
    ...analysis,
    original_request: original,
    reply_evidence: analysis.original_request.slice(prefix.length),
  };
}
