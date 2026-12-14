import { assembleEvidence, pastePage, type EvidenceFile } from "@/core/evidence/sources";
import type { DraftV2 } from "./storage";

export type ProjectSummary = {
  id: string;
  name: string;
  revision: number;
  updatedAt: string;
  accessUntil: number | null;
};
export type Project = ProjectSummary & { draft: DraftV2 };

// These fields are immutable reducer values. Stage navigation, timestamps and
// the legacy briefEdits placeholder never invalidate a saved project.
export function projectEdited(current: DraftV2, saved: DraftV2) {
  const keys = [
    "request",
    "sources",
    "result",
    "protectBaseline",
    "protectRevision",
    "checklistDone",
    "replyAnswers",
    "snapshot",
    "acceptance",
    "workPack",
  ] as const;
  return keys.some((key) => current[key] !== saved[key]);
}

export function isAnalysisStale({
  request,
  result,
  sources = [],
}: Pick<DraftV2, "request" | "result"> & {
  sources?: EvidenceFile[];
}): boolean {
  if (!result) return false;
  const { text, pages } = assembleEvidence(request, sources);
  // Pre-reconciliation guest drafts did not have a virtual text page.
  // Keep edits available when their original request still matches.
  if (!sources.length && !result.source_pages) return text !== result.original_request;
  if (!sources.length && !pages.length && text && result.reply_evidence)
    pages.push(pastePage(text));
  const saved = result.source_pages?.filter((p) => p.kind !== "reply") ?? [];
  return (
    text !== result.original_request ||
    pages.length !== saved.length ||
    pages.some((p, i) => {
      const s = saved[i];
      return (
        p.start !== s.start ||
        p.end !== s.end ||
        p.source_id !== s.source_id ||
        p.name !== s.name ||
        p.kind !== s.kind ||
        p.page !== s.page ||
        p.revision !== s.revision ||
        p.ocr_start !== s.ocr_start ||
        p.confidence !== s.confidence
      );
    })
  );
}
