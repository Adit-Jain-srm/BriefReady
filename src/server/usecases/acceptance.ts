import { z } from "zod";
import {
  analysisResultSchema,
  buildAcceptanceCriteria,
  type AcceptanceCriterion,
} from "@/core";
import { sanitizeClientAnalysis } from "@/server/security/sanitize-analysis";

const criterionSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  description: z.string(),
  status: z.enum(["proposed", "confirmed", "rejected"]),
  requirement_ids: z.array(z.string()),
  evidence_quotes: z.array(z.string()),
});

const acceptanceInputSchema = z.object({
  analysis: analysisResultSchema,
  action: z.enum(["build", "confirm", "reject"]).default("build"),
  ids: z.array(z.string().min(1)).max(200).optional(),
  /** Prior criteria so confirm/reject preserve sibling statuses. */
  criteria: z.array(criterionSchema).optional(),
});

export type AcceptanceUseCaseResult =
  | { ok: true; criteria: AcceptanceCriterion[] }
  | { ok: false; status: number; error: string };

export function runAcceptance(body: unknown): AcceptanceUseCaseResult {
  const parsed = acceptanceInputSchema.safeParse(body);
  if (!parsed.success) {
    return {
      ok: false,
      status: 400,
      error: parsed.error.issues[0]?.message ?? "Invalid acceptance payload",
    };
  }

  const seeded = buildAcceptanceCriteria(
    sanitizeClientAnalysis(parsed.data.analysis),
  );
  const byId = new Map(seeded.map((c) => [c.id, c]));
  // Generated IDs are positional and may recur for a different scope.
  for (const prior of parsed.data.criteria ?? []) {
    const base = byId.get(prior.id);
    if (
      !base ||
      base.title !== prior.title ||
      base.requirement_ids[0] !== prior.requirement_ids[0] ||
      base.evidence_quotes[0] !== prior.evidence_quotes[0]
    )
      continue;
    byId.set(prior.id, { ...base, status: prior.status });
  }
  const criteria = [...byId.values()];
  if (parsed.data.action === "build") return { ok: true, criteria };

  const selectedIds = new Set(
    parsed.data.ids ?? criteria.map((criterion) => criterion.id),
  );
  const status =
    parsed.data.action === "confirm"
      ? ("confirmed" as const)
      : ("rejected" as const);

  return {
    ok: true,
    criteria: criteria.map((criterion) =>
      selectedIds.has(criterion.id) ? { ...criterion, status } : criterion,
    ),
  };
}
