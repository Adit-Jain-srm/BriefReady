import { z } from "zod";
import { analyzeRequest } from "@/core/pipeline/analyze";
import { buildWorkPack } from "@/core/work-pack/build";
import { buildAcceptanceCriteria } from "@/core/acceptance/build";
import { evidenceCorpus } from "@/core/evidence/corpus";
import {
  intakeSchema,
  MAX_REQUEST_CHARS,
  type Requirement,
} from "@/core/domain";
import { canonicalizeConfirmedScope } from "@/core/snapshot/canonicalize";
import { hashCanonical } from "@/core/snapshot/hash-node";
import { sanitizeClientAnalysis } from "@/server/security/sanitize-analysis";
import { draftV2Schema, type DraftV2 } from "@/lib/storage";
import { isAnalysisStale } from "@/lib/projects";

export const projectInput = z.strictObject({
  name: z.string().trim().min(1).max(100),
  draft: draftV2Schema,
});
export const revisionInput = z.strictObject({
  revision: z.number().int().positive(),
});
export const updateInput = projectInput.extend({
  ...revisionInput.shape,
  approvedScope: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
});

// The owner must explicitly acknowledge the scope of the exact replacement.
// Revision checks separately prevent an approval from overwriting a newer save.
export function scopeApproved(
  previous: DraftV2,
  next: DraftV2,
  approval?: string,
) {
  const proposed = canonicalizeConfirmedScope(next.result);
  return (
    canonicalizeConfirmedScope(previous.result) === proposed ||
    approval === hashCanonical(proposed)
  );
}

const evidenceKey = (r: Requirement) =>
  JSON.stringify([
    r.claim_key,
    r.category,
    r.title,
    r.polarity,
    r.source_quote,
    r.intent,
    r.source_start,
    r.source_end,
    // Each excerpt must be associated with this claim on replay. The schema
    // already checks its coordinates, but a real quote can belong to another row.
    r.evidence_spans?.map(({ start, end, quote }) => [start, end, quote]),
  ]);

// A real substring alone cannot justify a different deliverable. Replay the
// original evidence, including reply decisions and OCR regions, before saving.
export function verifiedDraft(draft: DraftV2): DraftV2 | null {
  if (draft.request.length > MAX_REQUEST_CHARS || isAnalysisStale(draft))
    return null;
  const { result, request, sources } = draft;
  if (
    (sources.length || result) &&
    !intakeSchema.safeParse({ request, sources }).success
  )
    return null;
  const updatedAt = new Date().toISOString();
  if (!result) {
    return {
      ...draft,
      snapshot: null,
      acceptance: [],
      workPack: null,
      updatedAt,
    };
  }
  const corpus = evidenceCorpus(result);
  if (!result.source_pages && corpus.length > MAX_REQUEST_CHARS) return null;
  const replay = analyzeRequest(corpus, { sourcePages: result.source_pages });
  const corroborated = new Set(
    replay.requirements
      .filter((r) => (r.evidence_spans?.length ?? 0) > 1)
      .map(evidenceKey),
  );
  const supported = new Set(
    replay.requirements
      .filter((r) => r.status === "confirmed")
      .map(evidenceKey),
  );
  const analysis = sanitizeClientAnalysis(result);
  if (
    new Set(result.requirements.map((r) => r.id)).size !==
    result.requirements.length
  )
    return null;
  for (const [index, row] of result.requirements.entries()) {
    const { source_start: start, source_end: end, source_quote: quote } = row;
    if (
      (row.evidence_spans?.length ?? 0) > 1 &&
      !corroborated.has(evidenceKey(row))
    )
      return null;
    if (row.status === "missing") {
      if (quote || start !== null || end !== null) return null;
    } else if (
      !quote ||
      start === null ||
      end === null ||
      start < 0 ||
      end > corpus.length ||
      corpus.slice(start, end) !== quote
    )
      return null;
    if (
      row.status === "confirmed" &&
      (analysis.requirements[index].status !== "confirmed" ||
        !supported.delete(evidenceKey(row)))
    )
      return null;
  }
  if (
    draft.snapshot &&
    draft.snapshot.hash !== hashCanonical(canonicalizeConfirmedScope(analysis))
  )
    return null;
  const acceptance = draft.acceptance.length
    ? buildAcceptanceCriteria(analysis).map((criterion) => {
        const saved = draft.acceptance.find(
          (item) =>
            item.id === criterion.id &&
            item.title === criterion.title &&
            item.requirement_ids[0] === criterion.requirement_ids[0] &&
            item.evidence_quotes[0] === criterion.evidence_quotes[0],
        );
        return { ...criterion, status: saved?.status ?? criterion.status };
      })
    : [];
  return {
    ...draft,
    result: analysis,
    acceptance,
    updatedAt,
    workPack: draft.workPack ? buildWorkPack(analysis) : null,
  };
}
